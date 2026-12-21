param(
    [Parameter(Mandatory)][int]$WorkerId,
    [Parameter(Mandatory)][guid]$WorkerToken
)

$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)

Add-Type -TypeDefinition @'
using System;
using System.ComponentModel;
using System.Runtime.InteropServices;
using Microsoft.Win32.SafeHandles;

public static class PiDeskInstallJob
{
    [StructLayout(LayoutKind.Sequential)]
    private struct BasicLimits
    {
        public long ProcessTime, JobTime;
        public uint Flags;
        public UIntPtr MinimumWorkingSet, MaximumWorkingSet;
        public uint ActiveProcessLimit;
        public UIntPtr Affinity;
        public uint Priority, SchedulingClass;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct ExtendedLimits
    {
        public BasicLimits Basic;
        public ulong ReadOperations, WriteOperations, OtherOperations;
        public ulong ReadBytes, WriteBytes, OtherBytes;
        public UIntPtr ProcessMemoryLimit, JobMemoryLimit, PeakProcessMemory, PeakJobMemory;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct Accounting
    {
        public long UserTime, KernelTime, PeriodUserTime, PeriodKernelTime;
        public uint Faults, TotalProcesses, ActiveProcesses, TerminatedProcesses;
    }

    [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    private static extern SafeFileHandle CreateJobObjectW(IntPtr attributes, string name);

    [DllImport("kernel32.dll", SetLastError = true)]
    private static extern bool SetInformationJobObject(SafeFileHandle job, int kind, ref ExtendedLimits data, uint size);

    [DllImport("kernel32.dll", SetLastError = true)]
    private static extern bool AssignProcessToJobObject(SafeFileHandle job, IntPtr process);

    [DllImport("kernel32.dll", SetLastError = true)]
    private static extern bool TerminateJobObject(SafeFileHandle job, uint exitCode);

    [DllImport("kernel32.dll", SetLastError = true)]
    private static extern bool QueryInformationJobObject(SafeFileHandle job, int kind, out Accounting data, uint size, IntPtr returnedLength);

    public static SafeFileHandle Attach(IntPtr process)
    {
        var job = CreateJobObjectW(IntPtr.Zero, null);
        if (job.IsInvalid) throw new Win32Exception(Marshal.GetLastWin32Error(), "CreateJobObjectW");
        try
        {
            var limits = new ExtendedLimits();
            limits.Basic.Flags = 0x2000; // JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE
            if (!SetInformationJobObject(job, 9, ref limits, (uint)Marshal.SizeOf(typeof(ExtendedLimits))))
                throw new Win32Exception(Marshal.GetLastWin32Error(), "SetInformationJobObject");
            if (!AssignProcessToJobObject(job, process))
                throw new Win32Exception(Marshal.GetLastWin32Error(), "AssignProcessToJobObject");
            return job;
        }
        catch
        {
            job.Dispose();
            throw;
        }
    }

    public static uint ActiveProcesses(SafeFileHandle job)
    {
        Accounting data;
        if (!QueryInformationJobObject(job, 1, out data, (uint)Marshal.SizeOf(typeof(Accounting)), IntPtr.Zero))
            throw new Win32Exception(Marshal.GetLastWin32Error(), "QueryInformationJobObject");
        return data.ActiveProcesses;
    }

    public static void Stop(SafeFileHandle job)
    {
        if (!TerminateJobObject(job, 1))
            throw new Win32Exception(Marshal.GetLastWin32Error(), "TerminateJobObject");
    }
}
'@

$worker = [System.Diagnostics.Process]::GetProcessById($WorkerId)
try {
    $workerHandle = $worker.Handle
    # Verify the launch token while holding the process handle to prevent PID reuse.
    $entry = Get-CimInstance Win32_Process -Filter "ProcessId = $WorkerId"
    if ($worker.HasExited -or -not ([string]$entry.CommandLine).EndsWith(" --job=$WorkerToken", [StringComparison]::Ordinal)) {
        throw "Unable to verify npm install worker: pid=$WorkerId"
    }
    $job = [PiDeskInstallJob]::Attach($workerHandle)
} finally {
    $worker.Dispose()
}

try {
    [Console]::WriteLine('ready')
    # EOF also arrives if the supervisor exits unexpectedly.
    $null = [Console]::ReadLine()
    $active = [PiDeskInstallJob]::ActiveProcesses($job)
    if ($active -gt 0) {
        [PiDeskInstallJob]::Stop($job)
        $clock = [System.Diagnostics.Stopwatch]::StartNew()
        do {
            $remaining = [PiDeskInstallJob]::ActiveProcesses($job)
            if ($remaining -eq 0) { break }
            Start-Sleep -Milliseconds 50
        } while ($clock.Elapsed.TotalSeconds -lt 5)
        if ($remaining -gt 0) { throw "Install Job did not drain: active=$remaining" }
    }
    [Console]::WriteLine("released $active")
} finally {
    $job.Dispose()
}
