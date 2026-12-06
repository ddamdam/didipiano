// Keep earlier versions of the player compatible with the unified catalog endpoint.
export function POST() {
  return new Response(null, {status:303,headers:{Location:"/api/sheets?id=interstellar-piano-beginner"}});
}
