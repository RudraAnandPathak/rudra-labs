// A stand-in for the Gemini REST API, used ONLY by automated tests. It is not Gemini and proves nothing about Gemini's behaviour.
// Behaviour is chosen by the request: extraction returns one real quote plus one fabricated quote; questions containing STUBFAIL return 500,
// STUBNUMBERS returns an answer with an invented figure, STUBNOCITE returns an uncited answer; anything else answers from the first excerpt.
import http from "node:http";
const port = Number(process.env.STUB_PORT || 8795);
const send = (res, status, body) => { res.writeHead(status, { "content-type": "application/json" }); res.end(JSON.stringify(body)); };
const reply = (res, text) => send(res, 200, { candidates: [{ content: { parts: [{ text }] }, finishReason: "STOP" }] });

http.createServer((req, res) => {
  let raw = "";
  req.on("data", (c) => (raw += c));
  req.on("end", () => {
    if (req.method !== "POST" || !/:generateContent$/.test(req.url || "")) return send(res, 404, { error: "not found" });
    if (!req.headers["x-goog-api-key"]) return send(res, 401, { error: "no key" });
    const body = JSON.parse(raw || "{}");
    const system = body.systemInstruction?.parts?.[0]?.text ?? "";
    const prompt = body.contents?.[0]?.parts?.map((p) => p.text).join("") ?? "";
    if (prompt.includes("STUBFAIL")) return send(res, 500, { error: "boom" });
    if (system.startsWith("You extract facts")) {
      const m = /Performance Security[^\n]{0,200}/i.exec(prompt) || /Bid Security[^\n]{0,200}/i.exec(prompt);
      const real = m ? m[0].slice(0, 120) : "";
      return reply(res, JSON.stringify({
        fields: [{ key: "emd", entries: [...(real ? [{ text: "Stated security amount", quote: real, page: 1 }] : []), { text: "Invented", quote: "This sentence is not in the tender at all and was made up.", page: 1, amount: 99999999 }] }],
        requirements: [], risks: [{ title: "Invented risk", severity: "high", interpretation: "Made up", quote: "Nothing like this appears anywhere in the file.", page: 1 }],
      }));
    }
    if (system.startsWith("You answer questions")) {
      const first = /\[(c\d+)\] \(page (\d+)[^)]*\) ([^\n]+)/.exec(prompt);
      if (!first) return reply(res, JSON.stringify({ answerable: false, answer: "", citations: [] }));
      if (prompt.includes("STUBNUMBERS")) return reply(res, JSON.stringify({ answerable: true, answer: "The amount is Rs. 7,77,77,777 as stated.", citations: [first[1]] }));
      if (prompt.includes("STUBNOCITE")) return reply(res, JSON.stringify({ answerable: true, answer: "It says something.", citations: ["c99"] }));
      return reply(res, JSON.stringify({ answerable: true, answer: `The tender says: ${first[3].slice(0, 160)}`, citations: [first[1]] }));
    }
    if (system.startsWith("You write a short executive summary")) {
      if (prompt.includes("STUBNUMBERS")) return reply(res, "This tender is worth Rs. 88,88,88,888.");
      return reply(res, "This is a short summary written from the supplied facts only.");
    }
    return reply(res, "{}");
  });
}).listen(port, "127.0.0.1", () => console.log(`gemini stub on ${port}`));
