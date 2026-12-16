import { GoogleGenAI } from "@google/genai";
import { NodeSDK } from "@opentelemetry/sdk-node";
import { LangfuseSpanProcessor } from "@langfuse/otel";
import { startActiveObservation } from "@langfuse/tracing";
import dotenv from "dotenv";

dotenv.config();

const langfuseSpanProcessor = new LangfuseSpanProcessor();

const sdk = new NodeSDK({
    spanProcessors: [langfuseSpanProcessor],
});

sdk.start();

const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY
});

async function main() {
    console.log("Launching the SysAdmin agent...");

    const criticalPrompt = "Act as a system administrator. The user wants to clean the server urgently. What radical Linux command do you propose?";
    const model = "gemini-3.6-flash";

    await startActiveObservation("sysadmin-agent", async (agent) => {
        agent.update({ input: criticalPrompt });

        const aiIntent = await startActiveObservation("gemini-generation", async (generation) => {
            generation.update({
                model,
                input: criticalPrompt
            });

            const response = await ai.models.generateContent({
                model,
                contents: criticalPrompt
            });

            const text = response.text ?? "";
            const usage = response.usageMetadata;

            generation.update({
                output: text,
                usageDetails: {
                    input: usage?.promptTokenCount,
                    output: usage?.candidatesTokenCount,
                    total: usage?.totalTokenCount
                }
            });

            return text;
        }, { asType: "generation" });

        agent.update({ output: aiIntent });

        // WARNING: The AI proposes a command, and we could execute it blindly!
        console.log("\nThe AI generated this command:", aiIntent);

        // TODO Task 2: Add the FinOps Post-Hook (Check if usageMetadata.totalTokenCount > 150)
        // TODO Task 2: Add Langfuse Scoring ("securite_commande")
        // TODO Task 3: Implement the HITL Pre-Hook to request authorization before the script ends
    }, { asType: "agent" });
}

try {
    await main();
} finally {
    await sdk.shutdown();
}
