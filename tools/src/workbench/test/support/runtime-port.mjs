// Preloaded into every test process (package.json's test script): a runtime port of its own, for
// the fixtures whose .env names none. The runtime is on 3092 by default, as the runtime's rules say;
// test files run at once, so on one port they would meet each other's runtimes (or a real one).
import net from "node:net";

if (!process.env.MDE_RUNTIME_PORT && !process.env.MDE_RUNTIME_URL) {
  process.env.MDE_RUNTIME_PORT = String(await new Promise((resolve, reject) => {
    const probe = net.createServer();
    probe.once("error", reject);
    probe.listen(0, "127.0.0.1", () => { const { port } = probe.address(); probe.close(() => resolve(port)); });
  }));
}
