import { OrchestrationContext } from "../types";
import { calculateStrength } from "../strengthCalculator";
import { StageResult } from "../../execution/stage.types";

export async function confirmationStage(
  ctx: OrchestrationContext,
): Promise<StageResult> {
  const session = ctx.session;

  if (!session?.schema || !session?.mappedFields) {
    return {
      nextStage: "init",
      response: {
        stage: "init",
        message: "Session invalid. Please restart.",
        required_action: { type: "provide_issuer_identity" },
      },
    };
  }

  // Handle mapping overrides from legacy controller (passed via context)
  if (ctx.mappingOverrides && Object.keys(ctx.mappingOverrides).length > 0) {
    const mappingOverrides = ctx.mappingOverrides;
    const updatedMappedFields = {
      ...session.mappedFields,
      ...mappingOverrides,
    };
    const updatedOverrides = {
      ...session.overrides,
      mappingOverride: true,
    };

    const sessionPatch = {
      mappedFields: updatedMappedFields,
      overrides: updatedOverrides,
    };

    // Recalculate session with overrides for potential use
    const updatedSession = {
      ...session,
      ...sessionPatch,
    };

    // No message means user hasn't confirmed yet
    if (!ctx.message) {
      return {
        nextStage: "ready_for_creation",
        sessionPatch,
        response: {
          stage: "ready_for_creation",
          message: `Missing required fields: ${updatedSession.missingFields?.join(", ") || "none"}. Please confirm or resolve.`,
          strength: updatedSession.strength,
          required_action: { type: "confirm_mapping" },
        },
      };
    }

    // Parse confirmation message
    const isConfirming =
      ctx.message.toLowerCase().includes("confirm") ||
      ctx.message.toLowerCase().includes("yes") ||
      ctx.message.toLowerCase().includes("proceed");

    if (
      isConfirming &&
      (!updatedSession.missingFields ||
        updatedSession.missingFields.length === 0)
    ) {
      const confirmedSession = {
        ...updatedSession,
        mappingConfirmed: true,
      };
      const strength = calculateStrength(confirmedSession, "confirmation");

      const finalPatch = {
        ...sessionPatch,
        mappingConfirmed: true,
        strength,
      };

      return {
        nextStage: "ready_for_creation",
        sessionPatch: finalPatch,
        response: {
          stage: "ready_for_creation",
          message: "Mapping confirmed. Ready for certificate creation.",
          strength,
          required_action: { type: "create_certificates" },
        },
      };
    }

    // Handle resolution instructions via mapping interpreter
    if (
      updatedSession.missingFields &&
      updatedSession.missingFields.length > 0
    ) {
      const { interpretMappingMessage } =
        await import("../../services/mappingInterpreter.service");

      const interpretation = await interpretMappingMessage(
        ctx.message,
        updatedSession.missingFields,
      );

      if (interpretation.global_values) {
        const resolvedFields: Record<
          string,
          { mode: "global" | "per_row"; value?: string }
        > = {
          ...(session.resolvedFields || {}),
        };
        const finalMappedFields = { ...updatedMappedFields };

        for (const field of Object.keys(interpretation.global_values)) {
          const value = interpretation.global_values[field];
          finalMappedFields[field] = "__GLOBAL__";
          resolvedFields[field] = {
            mode: "global",
            value,
          };
        }

        const resolvedSession = {
          ...updatedSession,
          mappedFields: finalMappedFields,
          resolvedFields,
          missingFields: [],
          mappingConfirmed: true,
        };
        console.log("ENTERING CONFIRMATION STAGE");

        let strength = calculateStrength(resolvedSession, "confirmation");
        // Ensure structure and data are at 100% when resolved
        strength = {
          ...strength,
          structure: 100,
          data: 100,
          overall:
            strength.intent * 0.25 +
            100 * 0.35 +
            100 * 0.2 +
            strength.integrity * 0.2,
        };

        const resolutionPatch = {
          ...sessionPatch,
          mappedFields: finalMappedFields,
          resolvedFields,
          missingFields: [],
          mappingConfirmed: true,
          strength,
        };

        return {
          nextStage: "ready_for_creation",
          sessionPatch: resolutionPatch,
          response: {
            stage: "ready_for_creation",
            message:
              "Missing fields resolved globally. Ready for certificate creation.",
            strength,
            required_action: { type: "create_certificates" },
          },
        };
      }
    }

    return {
      nextStage: "ready_for_creation",
      sessionPatch,
      response: {
        stage: "ready_for_creation",
        message:
          "Unable to interpret instruction. Please confirm mapping or resolve missing fields.",
        required_action: { type: "confirm_mapping" },
      },
    };
  }

  // No message means user hasn't confirmed yet
  if (!ctx.message) {
    return {
      nextStage: "ready_for_creation",
      response: {
        stage: "ready_for_creation",
        message: `Missing required fields: ${session.missingFields?.join(", ") || "none"}. Please confirm or resolve.`,
        strength: session.strength,
        required_action: { type: "confirm_mapping" },
      },
    };
  }

  // Parse confirmation message
  const isConfirming =
    ctx.message.toLowerCase().includes("confirm") ||
    ctx.message.toLowerCase().includes("yes") ||
    ctx.message.toLowerCase().includes("proceed");

  if (
    isConfirming &&
    (!session.missingFields || session.missingFields.length === 0)
  ) {
    const updatedSession = {
      ...session,
      mappingConfirmed: true,
    };
    const strength = calculateStrength(updatedSession, "confirmation");

    const sessionPatch = {
      mappingConfirmed: true,
      strength,
    };

    return {
      nextStage: "ready_for_creation",
      sessionPatch,
      response: {
        stage: "ready_for_creation",
        message: "Mapping confirmed. Ready for certificate creation.",
        strength,
        required_action: { type: "create_certificates" },
      },
    };
  }

  // Handle resolution instructions via mapping interpreter
  if (session.missingFields && session.missingFields.length > 0) {
    const { interpretMappingMessage } =
      await import("../../services/mappingInterpreter.service");

    const interpretation = await interpretMappingMessage(
      ctx.message,
      session.missingFields,
    );

    if (interpretation.global_values) {
      // Apply global values
      const resolvedFields: Record<
        string,
        { mode: "global" | "per_row"; value?: string }
      > = {
        ...(session.resolvedFields || {}),
      };
      const updatedMappedFields = { ...(session.mappedFields || {}) };

      for (const field of Object.keys(interpretation.global_values)) {
        const value = interpretation.global_values[field];
        updatedMappedFields[field] = "__GLOBAL__";
        resolvedFields[field] = {
          mode: "global",
          value,
        };
      }

      const resolvedSession = {
        ...session,
        mappedFields: updatedMappedFields,
        resolvedFields,
        missingFields: [],
        mappingConfirmed: true,
      };

      let strength = calculateStrength(resolvedSession, "confirmation");
      // Ensure structure and data are at 100% when resolved
      strength = {
        ...strength,
        structure: 100,
        data: 100,
        overall:
          strength.intent * 0.25 +
          100 * 0.35 +
          100 * 0.2 +
          strength.integrity * 0.2,
      };

      const sessionPatch = {
        mappedFields: updatedMappedFields,
        resolvedFields,
        missingFields: [],
        mappingConfirmed: true,
        strength,
      };

      return {
        nextStage: "ready_for_creation",
        sessionPatch,
        response: {
          stage: "ready_for_creation",
          message:
            "Missing fields resolved globally. Ready for certificate creation.",
          strength,
          required_action: { type: "create_certificates" },
        },
      };
    }
  }

  return {
    nextStage: "ready_for_creation",
    response: {
      stage: "ready_for_creation",
      message:
        "Unable to interpret instruction. Please confirm mapping or resolve missing fields.",
      required_action: { type: "confirm_mapping" },
    },
  };
}
