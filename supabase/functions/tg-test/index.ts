Deno.serve(async () => {
  return new Response("This test endpoint is disabled.", {
    status: 410,
    headers: { "Content-Type": "text/plain" },
  });
});