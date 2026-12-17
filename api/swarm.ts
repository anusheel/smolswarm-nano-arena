import { createSwarmApiHandler } from '../src/lib/swarmCore.mjs';

export interface ServerlessReq {
  method?: string;
  headers?: Record<string, string | string[] | undefined>;
  body?: unknown;
}

export interface ServerlessRes {
  status: (code: number) => ServerlessRes;
  json: (payload: unknown) => void;
  setHeader: (name: string, value: string) => void;
  end: (body?: string) => void;
}

const swarmHandler = createSwarmApiHandler();

export default async function handler(req: ServerlessReq, res: ServerlessRes) {
  return swarmHandler(req, res);
}
