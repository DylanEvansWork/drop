# Drop

A family game for 1 to 12 people, each on their own phone. Songs, photos, clues, stupid facts and live minigames, and the best answer always wins.

**Play it: https://dylanevanswork.github.io/drop/**

One person taps *Host a game* and gets a four-letter code. Everyone else types it in or scans the QR code. There's nothing to install and nobody needs an account.

## How you score

Every round has the same five prizes: 500, 400, 300, 200 and 100. Nobody ever loses points, and the last round's worth double.

- **Songs and clues:** you win whatever number it's on when you name it. You type the answer in, so a wild guess gets you nowhere. You only get options to pick from once it's down to 100. The number waits while anybody's typing.
- **Everything else:** closest gets 500, second closest 400, and so on. How quick you were makes no difference.

## The rounds

- **Beat Drop**: name the song from less than a second of it
- **Penny Drop**: five clues, hardest first
- **Pin Drop**: work out where a photo was taken and pin it on the map
- **Jaw Drop**: guess how big or how heavy something ridiculous is
- **Mic Drop**: pin where the singer's from

The songs go by age. Everybody gets a turn at one picked for them: what was out when they were young, plus older stuff people never stopped playing. So a 12-year-old gets *Call Me Maybe* but not some forgotten number nine from the same year, and grandparents get the 50s, 60s and 70s.

And the minigames, all live against each other:

- **Eye Drop**: five quick tests of your eyes and timing. Count the dots, land the goose, cut the pizza, keep the beat, chop the sausage
- **Goose Drop**: chuck the goose at somebody before it honks
- **Piano Drop**: stay under the piano as long as you dare
- **Egg Drop**: tap when the egg hits the pan, except you can't see it
- **Rain Drop**: count the bananas and ignore the ducks
- **Face Drop**: find the miserable one before anyone else

There are five difficulty levels, from Easy to Evil.

## Changing the questions

They're plain text in `src/`: `trivia.txt`, `places.txt` and `sizes.txt`. The songs are in `songs.json`. After any change, run `python3 build.py`, which puts everything into `index.html`.

## How the phones talk to each other

There's no server. The host's phone runs the game, and every phone connects to four free public message relays. Everything sent is encrypted with a key made from the game's code. The relays come with no guarantees, so this is for a family night, not a business.

## Credits

Song clips stream from Apple Music. How much each song still gets played comes from Deezer. Maps are [OpenFreeMap](https://openfreemap.org), © OpenMapTiles, with data from OpenStreetMap, drawn with MapLibre. Photos stream from Wikimedia Commons, and each one's credit shows with its answer.
