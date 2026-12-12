# D-202 PR 2: rendered answer strings for the Hub Guard read (revision 2, after the Hub read of Dec 12)

Generated from `Q()` for a flying trip abroad (20 nights, JFK, a dog). "Link" is what the answer carries; it shows only when that partner is live in `/api/partners`, and then the card adds the tag "Comes with a link". Nothing is pre-selected; every answer is an enabled button.

Applied from the Hub read: G1 (carrier sub-line), G2 (eSIM sub-line, second wording), G3 (pet card shows all five answers), G4 (sponsored line beside the link after a choice, shown at the end), N1, N2, N3. N5 applied afterwards (label is now "Sitters on Rover"). Not applied, owner decides: N7 (tag scope).

## Pool or hot tub

**Pool or hot tub: what needs doing before you go?**

| answer | label | button sub-line | after choosing | link |
|---|---|---|---|---|
| self | We'll clean it and set it ourselves | Clean or swap the filter, balance the water, set the pump timer | Do it a day or two before you leave. If the filter is worn, swap in a new one. | Pool and hot-tub filters (p, discountfilterstore) |
| service | Our pool service keeps coming | Tell them your dates | Ask them to keep their usual visits. |  |
| someone | Someone I know checks it | Added to your helper's page | We add pool checks to their page. |  |

## Pets

**Who's looking after your pet?**

| answer | label | button sub-line | after choosing | link |
|---|---|---|---|---|
| known | Family or a friend | Care notes for them, and a way to see your pet from your phone | We'll write up care notes for them. Send them in one tap. | Pet cameras (p, petcube) |
| usual | Our usual sitter | Check they're free, and see your pet from your phone | Ask early, especially around holidays. We'll write their care notes. | Pet cameras (p, petcube) |
| paid | A new sitter | Find one near you | Meet them first. Sparkfare doesn't vet sitters. | Sitters on Rover (f, search:pet-sitters) |
| board | Boarding | Overnight stays with a local host | Line it up a few weeks ahead. | Boarding on Rover (f, search:pet-sitters) |
| with | Coming with us |  | Pet entry rules can take weeks. Check them early. | Pet entry rules (o) |

## Car, flying

**Any cars to sort for this trip?**

| answer | label | button sub-line | after choosing | link |
|---|---|---|---|---|
| rent | Renting one when we land | Compare rental cars at your destination | Bring your driver's license and the card you'll pay with. Check what the rental company asks for. | Rental cars (p, getrentacar, fallback qeeq) |
| airport | It's coming to the airport | Compare airport parking | Check what each lot charges for your dates. | Airport parking (p, parking-access) |
| drive | It stays in the driveway | Ask someone to move it now and then | A car that moves looks like someone's home. |  |
| garage | It's in the garage | Garage door and opener | Lock the garage and take the opener inside. |  |

## Car, not flying

**Any cars to sort for this trip?**

| answer | label | button sub-line | after choosing | link |
|---|---|---|---|---|
| drive | It stays in the driveway | Ask someone to move it now and then | A car that moves looks like someone's home. |  |
| garage | It's in the garage | Garage door and opener | Lock the garage and take the opener inside. |  |
| airport | It's coming to the airport | Compare airport parking | Check what each lot charges for your dates. | Airport parking (p, parking-access) |

## Getting there, flying

**How are you getting to the airport?**

| answer | label | button sub-line | after choosing | link |
|---|---|---|---|---|
| park | Park at the airport | Lots and prices near the airport | Pick a lot that suits how long you're away. | Airport parking (p, parking-access) |
| ride | Taxi or rideshare |  | We'll add a step to line up your ride. |  |
| drop | Someone drops me off |  |  |  |
| pick | And a ride waiting when I land | A driver meets you at arrivals |  | Welcome Pickups (p, welcome-pickups, fallback gettransfer) |

## Phone abroad

**Phone data abroad?**

| answer | label | button sub-line | after choosing | link |
|---|---|---|---|---|
| esim | An eSIM | Data when you land. Needs a phone that takes eSIMs. | Install it before you fly. | Yesim eSIM (p, yesim) |
| wifi | Wi-Fi only | Plus a VPN for hotel and airport Wi-Fi | Download offline maps first. | NordVPN (p, nordvpn) |
| carrier | My carrier's travel plan | Uses the plan you already have | Check the daily rate before you go. |  |

## Money abroad

**How will you pay abroad?**

| answer | label | button sub-line | after choosing | link |
|---|---|---|---|---|
| wise | A card made for spending abroad | Check the fees and rate before you pick | Order it ahead so it arrives before you fly. | Wise (p, wise) |
| usual | My usual card | Check its fees for spending abroad | Telling your bank goes on your list. |  |

## Mail, 20 nights

**What about the mail?**

| answer | label | button sub-line | after choosing | link |
|---|---|---|---|---|
| scan | Read it online while away | A virtual mailbox scans your letters | Set it up about three weeks before. | Mail scanning (p, us-global-mail) |
| hold | Hold it at the post office | Free, up to 30 days | It goes on your list for the week before. | USPS Hold Mail (o) |
| grab | Someone grabs it | Added to your helper's page | We'll add mail and packages to their page. |  |

## Mail, 10 nights

**What about the mail?**

| answer | label | button sub-line | after choosing | link |
|---|---|---|---|---|
| hold | Hold it at the post office | Free, up to 30 days | It goes on your list for the week before. | USPS Hold Mail (o) |
| grab | Someone grabs it | Added to your helper's page | We'll add mail and packages to their page. |  |

## After-choice card (G4): "Family or a friend", Petcube live, pet named Biscuit, leaving Apr 10 from JFK

The link and the sponsored line beside it, as rendered:

```html
<div class="svc"><a class="sv" href="/out/petcube?src=planner&rule=pet&bucket=7-10" target="_blank" rel="sponsored nofollow noopener noreferrer">Pet cameras ↗ </a><p class="tiny spd">Sponsored links here: Sparkfare may earn a commission if you buy through them, at no extra cost to you.</p></div>
```

The link carries only the step id and the trip-length range: no pet name, airport, place or date.

