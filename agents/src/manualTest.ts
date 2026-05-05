import { generateSchema } from "./services/schemaGenerator";

(async () => {
  try {
    const schema = await generateSchema(
      "Company HR",
      "Internship completion certificate for 6 months."

    );

    console.log("Schema Output:");
    console.log(JSON.stringify(schema, null, 2));

  } catch (error) {
    console.error("Error:", error);
  }
})();
