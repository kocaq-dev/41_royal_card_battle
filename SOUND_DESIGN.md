# 41 Royal Card Battle — Sound Design Integration

## Voice-over (local playback)

Voice-over uses the existing **Voice** toggle and volume setting. Only one character voice can play on a device at a time. Important voice moments duck the background music.

| Event | Voice file | Local listener |
|---|---|---|
| Match start | `satu dek satu tujuan.MP3` | Every player, once per match start |
| Shield activation | `perisai aktif.MP3` | Skill user |
| Shield blocks a skill | `yee pake perisai.MP3` | Attacker whose skill was blocked |
| Peek activation | `hahaha.MP3` | Skill user |
| Peek reaction | `haduuh jadi keliatan.MP3` | Player whose hand is peeked |
| Skip activation | `yee kocak di skip.MP3` | Skill user |
| Reverse activation | `sial di reverse.MP3` | Skill user |
| Thief activation | `dasar maling.MP3` | Skill user |
| Wizard activation | `simsalabim.MP3` | Skill user |
| Impostor activation | `gw tandain lu yeh.MP3` | Skill user |
| Devil activation | `duduk manis dan tonton aja yaa.MP3` | Skill user |
| God activation | `kemenangan didepan mata.MP3` | Skill user |
| Honesty activation | `haha saatnya melihat semuanya.MP3` | Skill user |

Single-target skill victims receive SFX only, not voice-over. Devil/God area victims also have no reaction voice assigned yet. `oke-giliranku.mp3` is no longer triggered automatically on turn changes.

The other supplied voice clips are retained in `assets/voice/` but intentionally have no automatic trigger yet: `ara ara`, `balikin ga sih`, `dih segitu doang`, `gawat dia mengintip`, both `giliran kamu` variants, `hahaha sukurin`, `hahahaha`, `mata batin terbuka`, `pungut aja kartunya jangan malu malu`, `saatnya balas dendam`, and `yee bocah kocak`.

## Skill activation SFX

- Common / Rare / Epic / Legendary use their matching `cast_*` assets.
- Mythic uses the new `cast_mythic.mp3` Royal Divine stinger, separate from `reveal_mythic.mp3`.
- Mythic activation is audible to all players: skill user and affected target at full local gain; spectators at 65% local gain.

## Match and round moments

- `reach41.mp3` plays when a player reaches 41, including when the player later chooses to continue.
- If that result ends in a 41 victory, `victory41.mp3` plays as the win cue. Ordinary win and loss use `victory.mp3` and `defeat.mp3`.
- Existing shuffle/deal SFX remain responsible for round-start card animation.

## Files

- Voice recordings: `assets/voice/`
- Generated Mythic activation sound: `assets/sfx/fx/cast_mythic.mp3`
- Generator recipe: `tools/make_sfx.py`
