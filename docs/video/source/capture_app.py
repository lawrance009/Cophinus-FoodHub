"""
Capture the live Cophinus app at iPhone size (390x844 @3x) with headless Edge,
in the states the film needs: home, restaurants, a kitchen, a dish, the basket,
checkout, and an order that the kitchen has really sent out for delivery.
Test accounts only (seed data on localhost).
"""
import asyncio
import base64
import json
import pathlib
import subprocess
import tempfile
import urllib.request

import aiohttp

OUT = pathlib.Path(__file__).parent / "app_screens"
OUT.mkdir(exist_ok=True)
API = "http://localhost:4000/api/v1"
WEB = "http://localhost:5173"
EDGE = r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
CUSTOMER = "amina.customer@chopdrop.test"
VENDOR = "mamarose.vendor@chopdrop.test"


def call(method, path, body=None, token=None):
    req = urllib.request.Request(API + path, method=method, data=json.dumps(body).encode() if body is not None else None)
    req.add_header("content-type", "application/json")
    if token:
        req.add_header("authorization", f"Bearer {token}")
    with urllib.request.urlopen(req) as r:
        return json.loads(r.read())["data"]


def login(email, staff=False):
    base = "/auth/staff/otp" if staff else "/auth/login/otp"
    otp = call("POST", f"{base}/request", {"email": email})["developmentOtp"]
    return call("POST", f"{base}/verify", {"email": email, "otp": otp})["accessToken"]


def prepare_order():
    cust = login(CUSTOMER)
    vend = login(VENDOR, staff=True)
    addresses = call("GET", "/customers/me/addresses", token=cust)
    addresses = addresses.get("addresses", addresses) if isinstance(addresses, dict) else addresses
    address = next((a for a in addresses if a["isDefault"]), addresses[0])
    kitchen = call("GET", "/restaurants/mama-rose-kitchen")["restaurant"]
    items = [i for c in kitchen["menuCategories"] for i in c["items"] if i["isAvailable"]]
    order = call("POST", "/orders", {"fulfillmentType": "DELIVERY", "addressId": address["id"],
                                      "items": [{"menuItemId": items[0]["id"], "quantity": 2}, {"menuItemId": items[1]["id"], "quantity": 1}]}, token=cust)["order"]
    for cmd in ("accept", "start-preparing", "mark-ready", "dispatch"):
        call("POST", f"/vendor/orders/{order['id']}/{cmd}", {}, token=vend)
    return order["id"], items


async def main():
    order_id, items = prepare_order()
    print("order on the way:", order_id)
    cart = [{"id": it["id"], "restaurantId": it.get("restaurantId", ""), "restaurantSlug": "mama-rose-kitchen", "restaurantName": "Mama Rose Kitchen",
             "name": it["name"], "priceXaf": it["priceXaf"], "imageUrl": it.get("imageUrl"), "quantity": q} for it, q in ((items[0], 2), (items[1], 1))]

    profile = tempfile.mkdtemp()
    edge = subprocess.Popen([EDGE, "--headless=new", "--remote-debugging-port=9333", f"--user-data-dir={profile}", "--hide-scrollbars", "about:blank"])
    try:
        async with aiohttp.ClientSession() as http:
            for _ in range(50):
                try:
                    async with http.get("http://127.0.0.1:9333/json/version") as r:
                        await r.json()
                        break
                except Exception:
                    await asyncio.sleep(0.2)
            async with http.get("http://127.0.0.1:9333/json/list") as r:
                page = next(p for p in await r.json() if p["type"] == "page")
            async with http.ws_connect(page["webSocketDebuggerUrl"], max_msg_size=0) as ws:
                seq = 0

                async def cdp(method, **params):
                    nonlocal seq
                    seq += 1
                    my = seq
                    await ws.send_json({"id": my, "method": method, "params": params})
                    while True:
                        msg = await ws.receive_json()
                        if msg.get("id") == my:
                            if "error" in msg:
                                raise RuntimeError(msg["error"])
                            return msg.get("result", {})

                async def js(expr):
                    res = await cdp("Runtime.evaluate", expression=expr, awaitPromise=True, returnByValue=True)
                    return res.get("result", {}).get("value")

                await cdp("Page.enable")
                await cdp("Emulation.setDeviceMetricsOverride", width=390, height=844, deviceScaleFactor=3, mobile=True)
                await cdp("Emulation.setEmulatedMedia", features=[{"name": "prefers-reduced-motion", "value": "no-preference"}])

                async def go(path, wait=2.6):
                    await cdp("Page.navigate", url=WEB + path)
                    await asyncio.sleep(wait)

                async def shot(name, full=False, scroll_first=True):
                    if full:
                        h = await js("document.documentElement.scrollHeight")
                        if scroll_first:  # trigger every scroll reveal, then return to the top
                            for y in range(0, int(h), 300):
                                await js(f"window.scrollTo(0,{y})")
                                await asyncio.sleep(0.12)
                            await js("window.scrollTo(0,0)")
                            await asyncio.sleep(1.2)
                        h = min(int(await js("document.documentElement.scrollHeight")), 5200)
                        res = await cdp("Page.captureScreenshot", format="png", captureBeyondViewport=True,
                                        clip={"x": 0, "y": 0, "width": 390, "height": h, "scale": 1})
                    else:
                        res = await cdp("Page.captureScreenshot", format="png")
                    (OUT / f"{name}.png").write_bytes(base64.b64decode(res["data"]))
                    print("captured", name)

                await go("/", 1.5)
                await js("sessionStorage.setItem('cophinus:opening-seen','1')")
                await go("/", 3.0)
                await shot("home")
                await shot("home_full", full=True)
                await go("/restaurants", 3.0)
                await shot("restaurants")
                await shot("restaurants_full", full=True)
                await go("/restaurants/mama-rose-kitchen", 7.0)
                await shot("kitchen")
                await shot("kitchen_full", full=True)
                await go(f"/food/{items[0]['id']}", 3.0)
                await shot("dish")
                # basket + signed-in customer
                await js(f"localStorage.setItem('chopdrop_guest_cart_v1', {json.dumps(json.dumps(cart))})")
                await js(f"""(async () => {{
                    const o = {{method:'POST', headers:{{'content-type':'application/json'}}, credentials:'include'}};
                    const r = await fetch('{API}/auth/login/otp/request', {{...o, body: JSON.stringify({{email:'{CUSTOMER}'}})}}).then(r=>r.json());
                    await fetch('{API}/auth/login/otp/verify', {{...o, body: JSON.stringify({{email:'{CUSTOMER}', otp: r.data.developmentOtp}})}});
                    return true; }})()""")
                await go("/cart", 3.0)
                await shot("cart")
                await go("/checkout", 3.2)
                await shot("checkout")
                await shot("checkout_full", full=True, scroll_first=False)
                await go(f"/account/orders/{order_id}", 3.5)
                await shot("tracking")
                await shot("tracking_full", full=True)
                await go("/auth", 2.5)
                await shot("signin")
    finally:
        edge.terminate()


asyncio.run(main())
