"""Lab C11 - talk to your AgentCore Gateway as an MCP client (standard library only).

Run in CloudShell or on your laptop:
    python3 c11_mcp_client.py

It asks for 4 values from the console (nothing is saved to disk):
  GATEWAY_URL    AgentCore -> Gateway -> your gateway -> "Gateway resource URL" (ends with /mcp)
  TOKEN_URL      the Cognito token endpoint, https://<domain>.auth.<region>.amazoncognito.com/oauth2/token
  CLIENT_ID      Cognito -> User pools -> (pool made by the gateway) -> App clients
  CLIENT_SECRET  same app client -> Show client secret
Optional SCOPE (e.g. "<gateway-name>/invoke"); leave blank to use the client's default.
You can also export them as environment variables with the same names.

What it shows (MCP = JSON-RPC 2.0 over HTTPS):
  1 OAuth client-credentials -> access token (inbound auth)
  2 initialize               -> server info + protocol version
  3 tools/list               -> the tools Gateway built from your Lambda target
  4 tools/call               -> Gateway invokes the Lambda with the arguments
  5 x_amz_bedrock_agentcore_search (if semantic search is on) -> find tools by meaning
"""
import base64, getpass, json, os, urllib.parse, urllib.request
from urllib.error import HTTPError


def ask(name, secret=False):
    v = os.environ.get(name)
    if v:
        return v
    return (getpass.getpass if secret else input)(f"{name}: ").strip()


GATEWAY_URL = ask("GATEWAY_URL")
TOKEN_URL = ask("TOKEN_URL")
CLIENT_ID = ask("CLIENT_ID")
CLIENT_SECRET = ask("CLIENT_SECRET", secret=True)
SCOPE = os.environ.get("SCOPE", "")
if "SCOPE" not in os.environ:
    SCOPE = input("SCOPE (optional, Enter to skip): ").strip()


def post(url, body, headers):
    req = urllib.request.Request(url, data=body, headers=headers, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            return r.read().decode()
    except HTTPError as e:
        raise SystemExit(f"HTTP {e.code} from {url}: {e.read().decode()[:400]}")


# 1 -------------------------------------------------------------- token
form = {"grant_type": "client_credentials"}
if SCOPE:
    form["scope"] = SCOPE
basic = base64.b64encode(f"{CLIENT_ID}:{CLIENT_SECRET}".encode()).decode()
tok = json.loads(post(TOKEN_URL, urllib.parse.urlencode(form).encode(),
                      {"Content-Type": "application/x-www-form-urlencoded",
                       "Authorization": f"Basic {basic}"}))
token = tok["access_token"]
print(f"1) token OK · type {tok.get('token_type')} · expires in {tok.get('expires_in')} s (token not printed)")

_id = 0


def mcp(method, params=None):
    global _id
    _id += 1
    body = json.dumps({"jsonrpc": "2.0", "id": _id, "method": method, "params": params or {}}).encode()
    raw = post(GATEWAY_URL, body, {"Content-Type": "application/json",
                                   "Accept": "application/json, text/event-stream",
                                   "Authorization": f"Bearer {token}"})
    # Gateway may answer as plain JSON or as a server-sent event ("data: {...}")
    for line in raw.splitlines():
        if line.startswith("data:"):
            raw = line[5:].strip()
    msg = json.loads(raw)
    if "error" in msg:
        print(f"   ! {method} error:", msg["error"])
    return msg.get("result", {})


# 2 -------------------------------------------------------------- initialize
init = mcp("initialize", {"protocolVersion": "2025-03-26", "capabilities": {},
                          "clientInfo": {"name": "c11-lab-client", "version": "1.0"}})
print("2) initialize ->", init.get("serverInfo"), "· protocol", init.get("protocolVersion"))

# 3 -------------------------------------------------------------- tools/list
tools = mcp("tools/list").get("tools", [])
print(f"3) tools/list -> {len(tools)} tool(s)")
for t in tools:
    print(f"   - {t['name']}: {t.get('description', '')[:70]}")
    print(f"     inputSchema: {json.dumps(t.get('inputSchema', {}))[:150]}")


def find(suffix):
    return next((t["name"] for t in tools if t["name"].endswith(suffix)), None)


# 4 -------------------------------------------------------------- tools/call
for suffix, args in [("get_leave_balance", {"employee_id": "ZK-10001"}),
                     ("get_hotel_cap", {"city": "London"})]:
    name = find(suffix)
    if not name:
        print(f"4) {suffix}: not in tools/list (did you add it to the target's schema?)")
        continue
    res = mcp("tools/call", {"name": name, "arguments": args})
    text = " ".join(c.get("text", "") for c in res.get("content", []))
    print(f"4) tools/call {name}({args}) -> {text[:200]}  isError={res.get('isError', False)}")

# 5 -------------------------------------------------------------- semantic tool search
if find("x_amz_bedrock_agentcore_search"):
    res = mcp("tools/call", {"name": "x_amz_bedrock_agentcore_search",
                             "arguments": {"query": "how much can I spend on a hotel"}})
    text = " ".join(c.get("text", "") for c in res.get("content", []))
    print("5) semantic tool search 'how much can I spend on a hotel' ->", text[:300])
else:
    print("5) semantic search tool not listed (it is optional when you create the gateway)")

print("\nSame protocol any MCP client uses (Strands, LangGraph, Claude Desktop, Q CLI ...):"
      "\n  point it at GATEWAY_URL with the Bearer token and it discovers these tools itself.")
