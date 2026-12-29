import { preview } from 'vite';

// Own the server so teardown closes this listener only, including on Windows.
// Keep the developer playground on 4173 independent of the production build under test.
export default async function startPreview({ projects }) {
  const { hostname, port } = new URL(projects[0].use.baseURL);
  const server = await preview({
    configFile: 'vite.config.demo.ts',
    preview: { host: hostname, port: Number(port), strictPort: true },
    logLevel: 'error',
  });
  return async () => {
    server.httpServer.closeAllConnections();
    await server.close();
  };
}
