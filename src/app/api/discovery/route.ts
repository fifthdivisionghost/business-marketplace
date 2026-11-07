import {catalogResponse} from "../../../server/discovery/service.ts";
export const dynamic="force-dynamic";
export async function GET(request:Request){return catalogResponse(request.headers,new URL(request.url).searchParams);}
