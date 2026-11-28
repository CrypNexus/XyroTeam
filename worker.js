
export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname.startsWith("/api/")) {
      return Response.json(
        { error: "API is not connected yet." },
        { status: 501 }
      );
    }

    return env.ASSETS.fetch(request);
  }
};
