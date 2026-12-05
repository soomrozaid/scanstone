If you asked ChatGPT, Claude or Grok to make a QR code, it can usually draw one in the chat. That is fine for a quick look. It is a weaker way to get something you will print, hang up or put on a table.

The picture in the chat is often a static code: your link is baked into the pattern, you cannot change it later, and you cannot see how many people scanned it. The image may also be too soft or too small to scan reliably once you print it. And if the assistant used some other company's short link to make the code, that link might stop working later. We compared what [11 QR companies say happens when you cancel](/blog/what-happens-to-qr-codes-when-you-cancel), with links to their own policies.

There are two better ways. You can connect Scanstone to the assistant, so it makes a real Scanstone code for you in the chat. Or you can have it send you to Scanstone with your link already filled in. Either way you get a sharp PNG or SVG you can test with your phone, and you choose whether you want a simple static code or a tracked short link you can edit later.

## Key facts

- A QR image in a chat is usually static, with no scan history and no way to change the destination after you print it.
- For a code that never expires and needs no account, use a prefilled Scanstone generator link. The tool fills in your destination. It does not create anything on our servers. You download the file yourself.
- For a code you can edit later, or whose scans you want to count, use the short-link form of that prefilled link. It opens our homepage with your destination filled in. It does not create the link until you accept a notice or make a free account.
- The Scanstone connector lets Claude, ChatGPT, Grok, Gemini or Cursor create a tracked code directly. The address is `https://www.scanstone.ca/api/mcp`. It works without an account, and each result includes a claim link to save the code to a free account.

## Connect Scanstone to your assistant

Add `https://www.scanstone.ca/api/mcp` as a custom connector:

- **Claude:** Customize, then Connectors. Click Add, then Add custom connector, paste the address and click Continue. Choose Sign in when needed. If Claude asks how to identify itself, choose Register automatically.
- **ChatGPT:** open Plugins, click the plus button, choose Add custom MCP server, paste the address, pick OAuth or no authentication, then Create as a plugin and install it. Your plan and workspace settings decide whether this option appears.
- **Grok:** grok.com/connectors, New Connector, then Custom. Paste the address.
- **Gemini:** Settings, Connected Apps, then Add a custom app under Custom apps. For now Google limits this to personal accounts in the US.
- **Cursor:** add `{"mcpServers": {"scanstone": {"url": "https://www.scanstone.ca/api/mcp"}}}` to `.cursor/mcp.json`.

Then ask:

> Make a QR code for https://example.com/menu that I can print, and tell me how many times it gets scanned.

If you have not signed in, the assistant has to show you a short notice first: without a free account, the link may not be kept forever. Say yes and it makes the code. The reply includes the QR image, PNG and SVG download links, the scst.one short link, and a claim link. Open the claim link, sign up or log in, and the code moves into your account with the same short link and any scans it already has. After that you can ask the assistant how many scans it has, or to change where it points, once you sign in through the connector.

The [For AI assistants](/ai#setup) page has the full steps, and the [privacy policy](/privacy#ai-connector) says what the connector stores.

## No connector? Ask for a prefilled link

You can say something like:

> Make me a QR code for https://example.com/menu that I can print. Don't draw the code in the chat. Give me a Scanstone link with the destination already filled in, then I'll download a PNG or SVG and test it with my phone before I print.

The link the assistant should give you looks like this:

`https://scanstone.ca/qr-code-generator?url=https%3A%2F%2Fexample.com%2Fmenu`

The `url` value has to be URL-encoded, so characters like `:`, `/` and `?` in your destination do not get mistaken for part of Scanstone's address. Most assistants will encode it if you ask them to.

When you open that page, the destination box is already filled and the preview is ready. [Download a PNG](/qr-code-generator) for everyday use, or an SVG if a print shop will set the type. Then point your phone at the preview or the downloaded file before you send it to print. Nothing is created on our side: a static code lives only in the file you download. There is no account and no expiry, because the link is written into the pattern itself. We explain that more in [Permanent QR code: how to make one that keeps working](/blog/permanent-qr-code).

If the destination is missing or is not a normal web link, the box stays empty and you can paste the link yourself.

## If you want scan counts, or to change the destination later

A static code cannot be edited after you print it, and it cannot tell you how often it was scanned. For that you need a dynamic code: the printed pattern holds a short scst.one link, and we forward each scan to the page you choose. You can change that page later without printing again.

Ask the assistant for this form instead:

`https://scanstone.ca/?url=https%3A%2F%2Fexample.com%2Fmenu#short-link`

That opens the Short link tab on our homepage with the destination already filled in. It does not create the link on its own. To make the link without an account, you still have to read a short notice, tick the box, and confirm. The notice exists because a link with no account is harder for us to keep forever, even though we do not set an expiry date on it. A free account is the straightforward way to keep it, edit the destination and see click counts.

You get 10 free dynamic codes or short links, with no card. Pro is $9 USD a month or $79 USD a year for 500. Existing redirects keep working if you cancel or stop paying. That is in section 2 of our [terms](/terms).

When your assistant has made a code you want to keep editing past the 10 free ones, [Pro yearly is $59 USD for the first year](/signup?next=%2Faccount%2Fupgrade%3Fplan%3Dyearly%26offer%3Dlaunch), then $79 USD a year, with the launch offer ending December 31, 2026. Cancel any time and existing codes keep redirecting.

## A 30-second check before you print

1. Open the Scanstone link (from the connector or a prefilled page) and confirm the destination is the page you meant.
2. Download a PNG or SVG.
3. Scan the preview or the file with your phone, and check that the right page opens.
4. If you made a short link without an account, open the claim link so you can find it again later.

If a code you already printed has stopped working, start with [QR code stopped working? How to find the cause and fix it](/blog/qr-code-stopped-working-how-to-fix).
