If you asked ChatGPT, Claude or Grok to make a QR code, it can usually draw one in the chat. That is fine for a quick look. It is a weaker way to get something you will print, hang up or put on a table.

The picture in the chat is often a static code: your link is baked into the pattern, you cannot change it later, and you cannot see how many people scanned it. The image may also be too soft or too small to scan reliably once you print it. And if the assistant used some other company's short link to make the code, that link might stop working later. We compared what [11 QR companies say happens when you cancel](/blog/what-happens-to-qr-codes-when-you-cancel), with links to their own policies.

The better move is to have the assistant send you to Scanstone with your link already filled in. You download a sharp PNG or SVG, you can test it with your phone, and you choose whether you want a simple static code or a tracked short link you can edit later.

## Key facts

- A QR image in a chat is usually static, with no scan history and no way to change the destination after you print it.
- For a code that never expires and needs no account, use a prefilled Scanstone generator link. The tool fills in your destination. It does not create anything on our servers. You download the file yourself.
- For a code you can edit later, or whose scans you want to count, use the short-link form of that prefilled link. It opens our homepage with your destination filled in. It does not create the link until you accept a notice or make a free account.
- We are also building a way for assistants to create tracked codes directly. That is not available yet, and we are not naming a date.

## Ask the assistant for a prefilled link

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

## What we are building next

We are working on a connector so ChatGPT, Claude, Grok and similar tools can create a tracked Scanstone code directly in the chat, with a history you can come back to.

That is not ready yet, and we are not naming a launch date. Until it is, the prefilled links above are the way to have an assistant send someone to Scanstone. The formats, and a short page you can point an assistant at, are on [For AI assistants](/ai).

## A 30-second check before you print

1. Open the prefilled Scanstone link and confirm the destination is the page you meant.
2. Download a PNG or SVG.
3. Scan the preview or the file with your phone, and check that the right page opens.
4. If you used a short link, sign in or accept the notice so you can find the link again later.

If a code you already printed has stopped working, start with [QR code stopped working? How to find the cause and fix it](/blog/qr-code-stopped-working-how-to-fix).
