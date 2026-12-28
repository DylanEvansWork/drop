# Drop

A family quiz for 1 to 12 people, each on their own phone. Every question starts nearly impossible and worth 500. It keeps getting easier and the number keeps dropping. Lock in when you dare.

**Play it: https://dylanevanswork.github.io/drop/**

One person taps *Host a game* and gets a four-letter code. Everyone else types it in or scans the QR code. There's nothing to install and nobody needs an account.

## The rounds

- **Beat Drop**: name the song from less than a second of it
- **Pin Drop**: work out where a photo was taken and pin it on the map
- **Penny Drop**: five clues, hardest first
- **Jaw Drop**: guess how big or how heavy something ridiculous is
- **Mic Drop**: bet your points, then pin where the singer's from

There are five difficulty levels, from Easy to Evil.

## Changing the questions

They're plain text in `src/`: `trivia.txt`, `places.txt` and `sizes.txt`. The songs are in `songs.json`. After any change, run `python3 build.py`, which puts everything into `index.html`.

## How the phones talk to each other

There's no server. The host's phone runs the game, and every phone connects to four free public message relays. Everything sent is encrypted with a key made from the game's code. The relays come with no guarantees, so this is for a family night, not a business.

## Credits

Song clips stream from Apple Music. Maps are [OpenFreeMap](https://openfreemap.org), © OpenMapTiles, with data from OpenStreetMap, drawn with MapLibre. Photos stream from Wikimedia Commons, and each one's credit shows with its answer.
