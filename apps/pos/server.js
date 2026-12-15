const http = require("node:http")
const fs = require("node:fs")
const path = require("node:path")

const PORT = 8001
const ROOT = __dirname

const MIME = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".png": "image/png",
}

// index.html is a static file with no build step, so the backend URL and
// publishable key it needs (browser-side, so they can't come from a
// server-only env lookup at runtime) are baked in as literal placeholder
// tokens and substituted here, on every request, from the environment.
const TEMPLATE_VARS = {
  __MEDUSA_BACKEND_URL__: process.env.MEDUSA_BACKEND_URL || "",
  __POS_PUBLISHABLE_KEY__: process.env.POS_PUBLISHABLE_KEY || "",
}

http
  .createServer((req, res) => {
    const reqPath = req.url === "/" ? "/index.html" : req.url
    const filePath = path.join(ROOT, path.normalize(reqPath).replace(/^(\.\.[/\\])+/, ""))

    fs.readFile(filePath, (err, data) => {
      if (err) {
        res.writeHead(404)
        res.end("Not found")
        return
      }
      const ext = path.extname(filePath)
      if (ext === ".html") {
        let html = data.toString("utf8")
        for (const [token, value] of Object.entries(TEMPLATE_VARS)) {
          html = html.split(token).join(value)
        }
        res.writeHead(200, { "Content-Type": MIME[ext] })
        res.end(html)
        return
      }
      res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream" })
      res.end(data)
    })
  })
  .listen(PORT, () => {
    console.log(`POS running at http://localhost:${PORT}`)
  })
