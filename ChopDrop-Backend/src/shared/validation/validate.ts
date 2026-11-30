import type { RequestHandler } from "express";
import type { ZodType } from "zod";

type RequestValidationTarget = "body" | "query" | "params";

type RequestValidationSchemas = Partial<Record<RequestValidationTarget, ZodType>>;

export function validateRequest(schemas: RequestValidationSchemas): RequestHandler {
  return (request, _response, next) => {
    const writableRequest = request as unknown as Record<RequestValidationTarget, unknown>;

    for (const target of Object.keys(schemas) as RequestValidationTarget[]) {
      const schema = schemas[target];

      if (schema) {
        const parsedValue = schema.parse(request[target]);

        if (target === "query") {
          Object.defineProperty(request, target, {
            value: parsedValue,
            configurable: true,
            enumerable: true,
            writable: true
          });
        } else {
          writableRequest[target] = parsedValue;
        }
      }
    }

    next();
  };
}
