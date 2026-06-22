import { Request, Response } from "express";
import { exec } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export const handleLocalCompile = async (req: Request, res: Response) => {
  try {
    const { languageId, sourceCode, input } = req.body ?? {};

    if (!languageId || typeof sourceCode !== "string") {
      return res.status(400).json({ error: "languageId and sourceCode are required" });
    }

    // Create temporary directory if it doesn't exist under backend workspace
    const tempDir = path.join(__dirname, "..", "..", "temp_run");
    if (!fs.existsSync(tempDir)) {
      fs.mkdirSync(tempDir, { recursive: true });
    }

    let fileName = "";
    let runCommand = "";
    let compileCommand = "";
    const uniqueId = Math.random().toString(36).substring(2, 10);
    const langId = Number(languageId);

    // ID mappings (consistent with frontend/src/components/code-editor/CodeExecution.tsx):
    // javascript: 102
    // python: 109
    // cpp: 105
    // java: 91
    // typescript: 101
    // csharp: 51
    // php: 98
    
    switch (langId) {
      case 102: // javascript
        fileName = `temp_${uniqueId}.js`;
        runCommand = `node ${fileName}`;
        break;
      case 101: // typescript
        fileName = `temp_${uniqueId}.ts`;
        runCommand = `npx tsx ${fileName}`;
        break;
      case 109: // python
        fileName = `temp_${uniqueId}.py`;
        runCommand = `python ${fileName}`;
        break;
      case 105: // cpp
        fileName = `temp_${uniqueId}.cpp`;
        const exeName = `temp_${uniqueId}` + (process.platform === "win32" ? ".exe" : ".out");
        compileCommand = `g++ ${fileName} -o ${exeName}`;
        runCommand = process.platform === "win32" ? `${exeName}` : `./${exeName}`;
        break;
      case 91: // java
        // For Java execution, class name matches file name
        let javaCode = sourceCode;
        const className = `Main_${uniqueId}`;
        javaCode = javaCode.replace(/public\s+class\s+[a-zA-Z0-9_$]+/g, `public class ${className}`);
        fileName = `${className}.java`;
        compileCommand = `javac ${fileName}`;
        runCommand = `java ${className}`;
        break;
      case 98: // php
        fileName = `temp_${uniqueId}.php`;
        runCommand = `php ${fileName}`;
        break;
      default:
        return res.status(400).json({ error: `Language ID ${languageId} is not supported locally.` });
    }

    const filePath = path.join(tempDir, fileName);
    fs.writeFileSync(filePath, langId === 91 ? (req.body.sourceCode.replace(/public\s+class\s+[a-zA-Z0-9_$]+/g, `public class Main_${uniqueId}`)) : sourceCode, "utf-8");

    const cleanup = () => {
      try {
        if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
        if (langId === 105) {
          const exePath = path.join(tempDir, `temp_${uniqueId}` + (process.platform === "win32" ? ".exe" : ".out"));
          if (fs.existsSync(exePath)) fs.unlinkSync(exePath);
        }
        if (langId === 91) {
          const classPath = path.join(tempDir, `Main_${uniqueId}.class`);
          if (fs.existsSync(classPath)) fs.unlinkSync(classPath);
        }
      } catch (err) {
        console.error("Cleanup error:", err);
      }
    };

    const execOptions = {
      cwd: tempDir,
      timeout: 8000, // 8s execution timeout
    };

    const runCode = () => {
      return new Promise<{ stdout: string; stderr: string }>((resolve) => {
        if (compileCommand) {
          exec(compileCommand, execOptions, (compileErr, compileStdout, compileStderr) => {
            if (compileErr) {
              resolve({
                stdout: compileStdout,
                stderr: compileStderr || compileErr.message,
              });
              return;
            }
            executeRun();
          });
        } else {
          executeRun();
        }

        function executeRun() {
          const child = exec(runCommand, execOptions, (err, stdout, stderr) => {
            resolve({
              stdout,
              stderr: stderr || (err ? err.message : ""),
            });
          });

          if (input && child.stdin) {
            child.stdin.write(input);
            child.stdin.end();
          }
        }
      });
    };

    const result = await runCode();
    cleanup();
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ error: err.message || "Failed to execute code locally" });
  }
};
