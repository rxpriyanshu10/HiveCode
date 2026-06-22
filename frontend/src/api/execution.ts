import { useMutation } from "@tanstack/react-query";

interface RunCodeProp {
  id: number;
  sourceCode: string;
  input: string;
}

const runCode = async ({ id, sourceCode, input }: RunCodeProp) => {
  const apiKey = import.meta.env.VITE_EXECUTION_API_KEY;
  if (!apiKey || apiKey.trim() === "") {
    // Fall back to local compilation backend endpoint
    const res = await fetch(`${import.meta.env.VITE_BASE_URL}/api/compile`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        languageId: id,
        sourceCode,
        input,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || "Failed to execute code locally");
    }
    return data;
  }
  const res = await fetch(
    `https://judge0-ce.p.rapidapi.com/submissions?base64_encoded=false&wait=true&fields=*`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-rapidapi-key": apiKey,
        "x-rapidapi-host": "judge0-ce.p.rapidapi.com",
      },
      body: JSON.stringify({
        language_id: id,
        source_code: sourceCode,
        stdin: input,
      }),
    }
  );
  const data = await res.json();

  if (!res.ok) {
    throw new Error(data.error || "Failed to execute code");
  }
  return data;
};

export const useExecuteCode = () => {
  return useMutation({
    mutationFn: (props: RunCodeProp) => runCode(props),
  });
};