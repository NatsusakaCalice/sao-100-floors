// MIT · Load gzip JSON without evaluating generated code.
export async function readMesh(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error('Mesh HTTP ' + response.status + ' ' + url.pathname);
  return new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).json();
}
