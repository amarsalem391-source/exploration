import { createFileRoute } from "@tanstack/react-router";

type Ingredient = {
  name: string;
  level: "safe" | "caution" | "warning";
  reason: string;
};

type AnalysisResult = {
  product_name: string;
  product_type: string;
  summary: string;
  overall_risk: "safe" | "caution" | "warning";
  ingredients: Ingredient[];
  warnings: string[];
};

export const Route = createFileRoute("/api/analyze")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const key = process.env.LOVABLE_API_KEY;
        if (!key) return new Response("Missing LOVABLE_API_KEY", { status: 500 });

        const { image, mimeType } = (await request.json()) as {
          image: string;
          mimeType: string;
        };
        if (!image) return new Response("Missing image", { status: 400 });

        const systemPrompt = `أنت خبير في تحليل مكونات المنتجات الغذائية ومستحضرات التجميل باللغة العربية.
حلل صورة المنتج (الملصق / قائمة المكونات) وأرجع نتيجة بصيغة JSON فقط بدون أي نص إضافي.
- استخرج اسم المنتج ونوعه (غذائي / تجميلي / غير معروف).
- لكل مكون: اذكر الاسم بالعربية، وحدد مستوى الخطورة:
  * "safe" = آمن
  * "caution" = يستخدم بحذر / جدلي
  * "warning" = ضار أو محظور أو مسبب للحساسية
- اذكر سببًا مختصرًا لكل تصنيف.
- في حقل warnings ضع قائمة بأهم التحذيرات الواضحة (مواد مسرطنة محتملة، مسببات حساسية شائعة، إضافات ممنوعة، إلخ).
- overall_risk: المستوى الإجمالي للمنتج.
- إذا لم تكن الصورة لمنتج أو لا توجد مكونات واضحة، أرجع overall_risk="warning" ووضّح في summary.`;

        const schema = {
          type: "object",
          properties: {
            product_name: { type: "string" },
            product_type: { type: "string" },
            summary: { type: "string" },
            overall_risk: { type: "string", enum: ["safe", "caution", "warning"] },
            ingredients: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  name: { type: "string" },
                  level: { type: "string", enum: ["safe", "caution", "warning"] },
                  reason: { type: "string" },
                },
                required: ["name", "level", "reason"],
              },
            },
            warnings: { type: "array", items: { type: "string" } },
          },
          required: [
            "product_name",
            "product_type",
            "summary",
            "overall_risk",
            "ingredients",
            "warnings",
          ],
        };

        const upstream = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${key}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model: "google/gemini-2.5-flash",
            messages: [
              { role: "system", content: systemPrompt },
              {
                role: "user",
                content: [
                  { type: "text", text: "حلل مكونات هذا المنتج وأرجع JSON فقط." },
                  {
                    type: "image_url",
                    image_url: { url: `data:${mimeType || "image/jpeg"};base64,${image}` },
                  },
                ],
              },
            ],
            response_format: {
              type: "json_schema",
              json_schema: { name: "analysis", strict: true, schema },
            },
          }),
        });

        if (!upstream.ok) {
          const text = await upstream.text();
          return new Response(text, { status: upstream.status });
        }

        const data = (await upstream.json()) as {
          choices?: { message?: { content?: string } }[];
        };
        const content = data.choices?.[0]?.message?.content ?? "{}";
        let parsed: AnalysisResult;
        try {
          parsed = JSON.parse(content) as AnalysisResult;
        } catch {
          return new Response("Invalid AI response", { status: 502 });
        }
        return Response.json(parsed);
      },
    },
  },
});
