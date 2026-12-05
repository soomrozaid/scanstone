When the domain inside a QR code expires, every printed copy of that code stops working at the same moment. The pattern still scans, but the phone opens an address that no longer answers, or a registrar's parking page. If the domain is then dropped, anyone can register it and from then on every scan goes to them. That is what happened to QR codes on some Xerox printer labels in the UK this autumn: the old support domain lapsed, a new owner registered it in October 2026, and by December the codes opened an adult site. The fix is boring and cheap: know which domains are on your print, keep them on auto-renew, and never let an old one go while anything printed still points at it.

## Key facts

- A QR code has no expiry date of its own. It holds a web address, and the code works only as long as the domain in that address is registered and pointed somewhere sensible.
- This applies to static and dynamic codes alike. A static code depends on your domain. A dynamic code depends on the QR company's short-link domain, and on yours if you used a custom domain.
- For .com, .net and other generic domains, ICANN rules say your registrar must email you about a month and about a week before expiry, and switch off the domain's normal address after it expires. Registrars may delete an expired domain at any time, after which there is a 30-day window to restore it before anyone else can take it. Country domains such as .ca and .co.uk have their own rules.
- Renewing in time restores every printed code with no reprint. Once someone else owns the domain, the only safe fix is new codes or a sticker over the old ones.

## What happened with the Xerox printer labels

Xerox printers serviced by Arena Group, a UK office equipment company Xerox bought in 2020, carried service labels with a QR code for support and opening service tickets. The code pointed at an Arena Group support domain. BleepingComputer reported on December 1, 2026 that the domain had been allowed to expire, that public registration records showed it registered again on October 12, 2026 by an owner hidden behind a privacy service, and that it now showed Chinese-language adult content. One reader said their organisation runs about 200 of these printers.

Xerox told BleepingComputer the old address was no longer connected to the company and that this "was not the result of a compromise of Xerox systems or accounts". It has started a label replacement programme and is telling customers not to scan the old labels ([The Verge](https://www.theverge.com/tech/1047901/xerox-uk-printers-qr-code-support-link-chinese-adult-site), [Dexerto](https://www.dexerto.com/entertainment/xerox-replaces-printer-support-labels-after-qr-codes-send-users-to-adult-site-3433039/)).

Nobody hacked anything. A company bought another company, the old domain stopped mattering to the people who paid the renewal bills, and stickers on hundreds of machines kept pointing at it. Rebrands, mergers, closed campaigns and old event sites cause most cases like this.

## Which of your codes depend on a domain

Scan each code and read the address your phone shows before you tap. The domain is the part just before the first single slash.

| What the code holds | Whose domain it is | Who has to keep it registered |
| --- | --- | --- |
| Your own page, like `yourcafe.com/menu` (static code) | Yours | You |
| A campaign or event site, like `springsale2025.com` (static code) | Yours, often forgotten | You, for as long as the print is out there |
| A QR company's short link, like `scst.one/abc123` or `qrco.de/...` (dynamic code) | The QR company's | The QR company, and the page it forwards to is still yours |
| A short link on your own custom domain, like `go.yourshop.com/menu` | Yours | You, and the QR company must still be serving it |
| WiFi details, a contact card or plain text | No domain at all | Nobody. These can't be hijacked this way |

The second row is the dangerous one. A main business domain gets renewed because email and the website would break without it. A one-off domain for a campaign, a product or a company you absorbed has nothing forcing anyone to renew it.

## How to keep your printed codes safe

1. **List every domain on print.** Scan your packaging, signs, manuals, labels, business cards and menus, and write down each domain with where it's printed. Include domains from old PDF manuals and product inserts, which was where BleepingComputer found the Arena Group address.
2. **Turn on auto-renew and keep the card current.** Most lapses are a card that expired or a renewal email nobody read.
3. **Send renewal notices to a shared inbox.** If the only person who gets the registrar's emails leaves, the reminders still arrive and nobody reads them. ICANN's own policy suggests registrars ask for a second contact address that isn't on the domain itself.
4. **Renew for several years.** Many registrars let you renew up to ten years ahead. For a domain that's printed on equipment or packaging, that's cheap insurance.
5. **Never drop an old domain while print is out.** After a rebrand or an acquisition, keep the old domain and redirect it to the new site. If you sell the business or the product line, put the domains in the handover list.
6. **Check expiry dates once a year.** ICANN's free [lookup tool](https://lookup.icann.org/) shows the registrar and the expiry date for most domains.

Prefer a domain you will keep for decades over a new one per campaign. `yourcafe.com/summer` is safer on a poster than `yourcafesummer.com`.

## If your code's domain already lapsed

- **It shows an "expired" or parking page from your registrar.** You can usually still renew it. Log in to the registrar today and renew. Once the domain resolves again, every printed code works again with nothing to reprint.
- **It was deleted but nobody else has it yet.** For generic domains there is a 30-day redemption period after deletion. Your registrar can restore it, usually for an extra fee.
- **Someone else registered it.** Assume every scan now goes to a stranger. Stop sending people to the code: cover it with a sticker that has a new code, or replace the print, and point the new code at a domain you control. Tell customers, the way Xerox did, so nobody keeps scanning old labels. You can try to buy the domain back, but don't count on it.

If you're scanning someone else's code and a support label, menu or sign opens something that has nothing to do with the business, close it and tell the business. Our [guide to scanning safely](/blog/is-it-safe-to-scan-a-qr-code) covers what to check before you tap.

## Static or dynamic: which is safer here?

Neither escapes the domain question. They just move it.

A static code from a free generator holds your own address, so there's no QR company in between, but your domain has to stay registered for as long as the print exists. A dynamic code holds the QR company's short link, so it depends on that company keeping its domain registered and its service running, and the page it forwards to still depends on your domain. What a dynamic code gives you is a way out: if your own domain lapses or you move site, you can point the short link at the new address without reprinting. With a static code you would need new print.

So for long-lived print, pick one of two setups. Either a static code to a domain your business will clearly keep, or a dynamic code from a company whose terms say codes keep working. Our [permanent QR code guide](/blog/permanent-qr-code) goes through both.

## Where Scanstone fits

Static codes from our [free QR code generator](/qr-code-generator) hold your address directly. Nothing of ours is involved when someone scans them, so keeping your domain renewed is the only thing they need.

Dynamic codes and [short links](/url-shortener) live on scst.one. If your own site moves or your old domain lapses, you can change where they point and the printed code follows. The free plan includes 10 of them, with no time limit and no scan cap. Our [terms](/terms) say existing redirects keep working if you cancel, downgrade or go over a limit, and that if Scanstone ever shuts down we give at least 90 days' email notice and a way to export your data. That promise depends on scst.one staying registered, so keeping it renewed is on us.

We don't offer custom domains yet, so a scst.one code can't be moved to your own domain later. If you want no dependency on any QR company, use a static code to a domain you own.

If you want a link ending you control, like scst.one/menu, that you can repoint without reprinting, [Pro yearly is $59 USD for the first year](/signup?next=%2Faccount%2Fupgrade%3Fplan%3Dyearly%26offer%3Dlaunch), then $79 USD a year, with the launch offer ending December 31, 2026. Cancel any time and existing codes keep redirecting.

## Common questions

### What happens to a QR code when the domain expires?

The code still scans, but the address inside it stops working. People see a browser error or a parking page from the registrar. If the domain is deleted and someone else registers it, every scan goes to their site instead. Every printed copy is affected at once.

### Will renewing the domain fix my printed QR codes?

Yes, if you renew before anyone else registers it. The printed code holds the same address, so once the domain points back at your site, every copy works again without a reprint.

### Can someone take over my QR code by buying my old domain?

Yes. They don't need to touch the code. Whoever owns the domain decides what the address in it opens, which is exactly what happened with the old Xerox support labels.

### Do dynamic QR codes avoid this problem?

Partly. A dynamic code lets you point the printed code at a new address if your own domain lapses, so you don't need to reprint. But it depends on the QR company's short-link domain and service staying up, so check that company's terms before you print.

### How do I check when a domain expires?

Use ICANN's lookup tool at lookup.icann.org, or log in to your registrar. Look for the expiry date and whether auto-renew is on. For country domains like .ca, the registry for that country may have its own lookup.

### Can a WiFi QR code be hijacked like this?

No. A WiFi code holds the network name and password in the pattern and opens no website, so there's no domain to expire. It only goes stale if you change the password.
