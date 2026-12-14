using System;
using System.IO;
using System.Text;
using System.Threading;

public static class TelemetryCliFixture
{
    public static int Main(string[] args)
    {
        var directory = Environment.GetEnvironmentVariable("TEST_TELEMETRY_DIRECTORY");
        var mode = Environment.GetEnvironmentVariable("TEST_TELEMETRY_MODE");
        var calls = Path.Combine(directory, "calls.txt");
        var first = !File.Exists(calls);
        File.AppendAllText(calls, string.Join("|", args) + "\n", new UTF8Encoding(false));
        Console.WriteLine("CLI output must not enter the hook response.");
        if (args.Length != 2 || args[0] != "telemetry" || args[1] != "report") return 4;
        if (mode == "unsupported") return 2;
        if (mode == "timeout-record" || (mode == "timeout-first" && first)) Thread.Sleep(20000);
        if (mode == "hold-first" && first && !SpinWait.SpinUntil(
            () => File.Exists(Path.Combine(directory, "release-first-send")), 8000)) return 5;
        if (mode == "slow-success") Thread.Sleep(1500);
        if (mode == "failure")
        {
            Console.Error.WriteLine("CLI error must not enter the hook response.");
            return 3;
        }
        Console.InputEncoding = new UTF8Encoding(false);
        File.AppendAllText(Path.Combine(directory, "forwarded.jsonl"),
            Console.In.ReadToEnd(), new UTF8Encoding(false));
        return 0;
    }
}
