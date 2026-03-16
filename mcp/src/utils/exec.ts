import { spawn } from "child_process";

export interface ExecResult {
  stdout: string;
  stderr: string;
  exitCode: number;
}

export interface ExecOptions {
  cwd?: string;
  timeout?: number;
}

/**
 * Execute a shell command, capturing stdout and stderr.
 * Never throws on non-zero exit -- returns exitCode instead.
 * Returns exitCode -1 on timeout.
 */
export async function exec(
  command: string,
  options: ExecOptions = {}
): Promise<ExecResult> {
  const { cwd, timeout = 30_000 } = options;

  return new Promise((resolve) => {
    const parts = command.split(" ");
    const cmd = parts[0];
    const args = parts.slice(1);

    const child = spawn(cmd, args, {
      cwd,
      shell: true,
      stdio: ["ignore", "pipe", "pipe"],
    });

    let stdout = "";
    let stderr = "";
    let killed = false;

    child.stdout.on("data", (data: Buffer) => {
      stdout += data.toString();
    });

    child.stderr.on("data", (data: Buffer) => {
      stderr += data.toString();
    });

    const timer = setTimeout(() => {
      killed = true;
      child.kill("SIGKILL");
      resolve({
        stdout,
        stderr: stderr + "\n[TIMEOUT] Process killed after " + timeout + "ms",
        exitCode: -1,
      });
    }, timeout);

    child.on("close", (code) => {
      clearTimeout(timer);
      if (!killed) {
        resolve({
          stdout,
          stderr,
          exitCode: code ?? 1,
        });
      }
    });

    child.on("error", (err) => {
      clearTimeout(timer);
      if (!killed) {
        resolve({
          stdout,
          stderr: stderr + "\n[ERROR] " + err.message,
          exitCode: 1,
        });
      }
    });
  });
}
