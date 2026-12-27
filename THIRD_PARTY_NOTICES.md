# Third-party notices

Via-MX includes material from the following third-party projects.

## Pixelify Sans and Silkscreen — typefaces

- **Used in:** all text. Pixelify Sans is the body and interface face; Silkscreen is the heading face. The web app loads them through `next/font/google` (`src/app/layout.tsx`) and the mobile app bundles them from the `@expo-google-fonts/pixelify-sans` and `@expo-google-fonts/silkscreen` packages (`apps/mobile/app/_layout.tsx`).
- **Pixelify Sans:** Copyright 2021 The Pixelify Sans Project Authors (https://github.com/eifetx/Pixelify-Sans).
- **Silkscreen:** Copyright 2001 The Silkscreen Project Authors (https://github.com/googlefonts/silkscreen).
- **Licence:** SIL Open Font License, Version 1.1 (full text at the end of this file). The fonts are used unmodified.

## Noto Emoji — map icons

- **Used in:** the map icon glyphs in `src/components/icons/glyphs.tsx`. Each derived glyph names its source emoji in a comment.
- **Source:** Noto Emoji, https://github.com/googlefonts/noto-emoji, image files under `2D/svg/` (table below).
- **Copyright:** Copyright 2013 Google Inc. All Rights Reserved.
- **Licence:** Apache License, Version 2.0 (full text below). The image resources in Noto Emoji are under Apache 2.0; the fonts are under the SIL Open Font License, which does not apply here.
- **Changes made by Via-MX** (all derived glyphs):
  - Gradients, highlights and shading were removed and each image was reduced to two or three flat colours.
  - Colours were mapped onto the Via-MX icon paint tokens, so every glyph follows the app's colour and mono icon modes.
  - Overlapping shapes were cut apart so no two regions stack, and small fragments were dropped.
  - Bold dark detail lines were added along the main internal edges.
  - The art was rescaled from the 128-unit canvas to Via-MX's 24-unit icon grid.
  - The croissant (`bakery`) also had its body and underside merged into one shape and five segment grooves added.

| Glyph | Source emoji | Noto file |
| --- | --- | --- |
| `tacos` | U+1F32E 🌮 | `2D/svg/emoji_u1f32e.svg` |
| `cocktail-bar` | U+1F378 🍸 | `2D/svg/emoji_u1f378.svg` |
| `vegan` | U+1F331 🌱 | `2D/svg/emoji_u1f331.svg` |
| `coffee` | U+2615 ☕ | `2D/svg/emoji_u2615.svg` |
| `seafood` | U+1F99E 🦞 | `2D/svg/emoji_u1f99e.svg` |
| `beach` | U+1F3D6 🏖 | `2D/svg/emoji_u1f3d6.svg` |
| `restaurant` | U+1F37D 🍽 | `2D/svg/emoji_u1f37d.svg` |
| `fine-dining` | U+1F6CE 🛎 | `2D/svg/emoji_u1f6ce.svg` |
| `steak` | U+1F969 🥩 | `2D/svg/emoji_u1f969.svg` |
| `pizza` | U+1F355 🍕 | `2D/svg/emoji_u1f355.svg` |
| `ramen` | U+1F35C 🍜 | `2D/svg/emoji_u1f35c.svg` |
| `brunch` | U+1F95E 🥞 | `2D/svg/emoji_u1f95e.svg` |
| `bakery` | U+1F950 🥐 | `2D/svg/emoji_u1f950.svg` |
| `dessert` | U+1F370 🍰 | `2D/svg/emoji_u1f370.svg` |
| `street-food` | U+1F362 🍢 | `2D/svg/emoji_u1f362.svg` |
| `wine-bar` | U+1F377 🍷 | `2D/svg/emoji_u1f377.svg` |
| `pub` | U+1F37A 🍺 | `2D/svg/emoji_u1f37a.svg` |
| `mezcal` | U+1F943 🥃 | `2D/svg/emoji_u1f943.svg` |
| `rooftop` | U+1F307 🌇 | `2D/svg/emoji_u1f307.svg` |
| `nightlife` | U+1FAA9 🪩 | `2D/svg/emoji_u1faa9.svg` |
| `park` | U+1F333 🌳 | `2D/svg/emoji_u1f333.svg` |
| `viewpoint` | U+1F52D 🔭 | `2D/svg/emoji_u1f52d.svg` |
| `museum` | U+1F3DB 🏛 | `2D/svg/emoji_u1f3db.svg` |
| `shopping` | U+1F6CD 🛍 | `2D/svg/emoji_u1f6cd.svg` |
| `spa` | U+2668 ♨ | `2D/svg/emoji_u2668.svg` |
| `activity` | U+1F3AF 🎯 | `2D/svg/emoji_u1f3af.svg` |
| `hidden-gem` | U+1F48E 💎 | `2D/svg/emoji_u1f48e.svg` |
| `book` | U+1F4DA 📚 | `2D/svg/emoji_u1f4da.svg` |
| `boot` | U+1F97E 🥾 | `2D/svg/emoji_u1f97e.svg` |
| `hotel` | U+1F6CF 🛏 | `2D/svg/emoji_u1f6cf.svg` |
| `transit` | U+1F683 🚃 | `2D/svg/emoji_u1f683.svg` |
| `ai` | U+2728 ✨ | `2D/svg/emoji_u2728.svg` |
| `plane` | U+2708 ✈ | `2D/svg/emoji_u2708.svg` |
| `home` | U+1F3E0 🏠 | `2D/svg/emoji_u1f3e0.svg` |
| `pin` | U+1F4CD 📍 | `2D/svg/emoji_u1f4cd.svg` |
| `check` | U+2714 ✔ | `2D/svg/emoji_u2714.svg` |
| `city` | U+1F3D9 🏙 | `2D/svg/emoji_u1f3d9.svg` |
| `luggage` | U+1F9F3 🧳 | `2D/svg/emoji_u1f9f3.svg` |
| `family` | U+1F9F8 🧸 | `2D/svg/emoji_u1f9f8.svg` |
| `mountain` | U+1F3D4 🏔 | `2D/svg/emoji_u1f3d4.svg` |
| `weekend` | U+2600 ☀ | `2D/svg/emoji_u2600.svg` |
| `wave` | U+1F30A 🌊 | `2D/svg/emoji_u1f30a.svg` |
| `neighborhood` | U+1F3D8 🏘 | `2D/svg/emoji_u1f3d8.svg` |
| `map` | U+1F5FA 🗺 | `2D/svg/emoji_u1f5fa.svg` |
| `calendar` | U+1F5D3 🗓 | `2D/svg/emoji_u1f5d3.svg` |
| `rain` | U+1F327 🌧 | `2D/svg/emoji_u1f327.svg` |
| `compass` | U+1F9ED 🧭 | `2D/svg/emoji_u1f9ed.svg` |
| `candle` | U+1F56F 🕯 | `2D/svg/emoji_u1f56f.svg` |
| `search` | U+1F50E 🔎 | `2D/svg/emoji_u1f50e.svg` |
| `walk` | U+1F6B6 🚶 | `2D/svg/emoji_u1f6b6.svg` |
| `camera` | U+1F4F7 📷 | `2D/svg/emoji_u1f4f7.svg` |
| `note` | U+1F3B5 🎵 | `2D/svg/emoji_u1f3b5.svg` |
| `play` | U+25B6 ▶ | `2D/svg/emoji_u25b6.svg` |
| `bird` | U+1F426 🐦 | `2D/svg/emoji_u1f426.svg` |
| `chat` | U+1F4AC 💬 | `2D/svg/emoji_u1f4ac.svg` |
| `burger` | U+1F354 🍔 | `2D/svg/emoji_u1f354.svg` |
| `whisky` | U+1F943 🥃 | `2D/svg/emoji_u1f943.svg` |
| `landmark` | U+1F3F0 🏰 | `2D/svg/emoji_u1f3f0.svg` |
| `gallery` | U+1F3A8 🎨 | `2D/svg/emoji_u1f3a8.svg` |
| `theatre` | U+1F3AD 🎭 | `2D/svg/emoji_u1f3ad.svg` |
| `cinema` | U+1F3AC 🎬 | `2D/svg/emoji_u1f3ac.svg` |
| `live-music` | U+1F3B8 🎸 | `2D/svg/emoji_u1f3b8.svg` |
| `church` | U+26EA ⛪ | `2D/svg/emoji_u26ea.svg` |
| `science` | U+1F52C 🔬 | `2D/svg/emoji_u1f52c.svg` |
| `festival` | U+1F3AA 🎪 | `2D/svg/emoji_u1f3aa.svg` |
| `swimming` | U+1F97D 🥽 | `2D/svg/emoji_u1f97d.svg` |
| `sports` | U+26BD ⚽ | `2D/svg/emoji_u26bd.svg` |
| `cycling` | U+1F6B2 🚲 | `2D/svg/emoji_u1f6b2.svg` |
| `boat` | U+26F5 ⛵ | `2D/svg/emoji_u26f5.svg` |
| `garden` | U+1F337 🌷 | `2D/svg/emoji_u1f337.svg` |
| `sauna` | U+2668 ♨️ | `2D/svg/emoji_u2668.svg` |
| `playground` | U+1F6DD 🛝 | `2D/svg/emoji_u1f6dd.svg` |
| `animals` | U+1F981 🦁 | `2D/svg/emoji_u1f981.svg` |
| `aquarium` | U+1F420 🐠 | `2D/svg/emoji_u1f420.svg` |
| `theme-park` | U+1F3A1 🎡 | `2D/svg/emoji_u1f3a1.svg` |
| `arcade` | U+1F579 🕹️ | `2D/svg/emoji_u1f579.svg` |
| `workshop` | U+1F3FA 🏺 | `2D/svg/emoji_u1f3fa.svg` |
| `market` | U+1F9FA 🧺 | `2D/svg/emoji_u1f9fa.svg` |
| `dog-friendly` | U+1F436 🐶 | `2D/svg/emoji_u1f436.svg` |
| `budget` | U+1F3F7 🏷️ | `2D/svg/emoji_u1f3f7.svg` |
| `sunset` | U+1F305 🌅 | `2D/svg/emoji_u1f305.svg` |

Not derived from Noto artwork:

- `route` is an original drawing; its composition (a road running to the horizon between verges) follows U+1F6E3 motorway.

No Twemoji or OpenMoji artwork is used.

## Noto Emoji — waved region flags

- **Used in:** the eighteen cuisine flag glyphs in `src/components/icons/glyphs.tsx`. Each flag function names its source emoji in a comment.
- **Source:** Noto Emoji, https://github.com/googlefonts/noto-emoji, files under `third_party/region-flags/waved-svg/` (table below), taken at commit `b3e3051a08`.
- **Licence of the flag designs:** public domain or otherwise exempt from copyright. Noto Emoji's README states that the flag images under `third_party/region-flags` are in the public domain or otherwise exempt from copyright. The region-flags LICENSE file (region-flags by Shervin Afshar, Behdad Esfahbod, Behnam Esfahbod and Roozbeh Pournader) lists the flags that are exempt under national law rather than explicitly tagged public domain; of the flags used here, that list includes Mexico.
- **Licence of the waved rendering:** the waved cloth and the darker hem around its edge were generated by the Noto Emoji project's own tooling (`rsheeter/warp`), which is part of the Apache 2.0 Noto Emoji repository. Via-MX treats that rendering as Copyright 2013 Google Inc. under the Apache License, Version 2.0 (full text below), and keeps this notice.
- **Changes made by Via-MX:**
  - Flag colours were matched to the nearest Via-MX icon paint token, so each flag follows the app's colour and mono icon modes. Four flag-specific tokens were added for this: `red`, `navy`, `ink` and `gold`.
  - Overlapping shapes were cut apart so no two regions stack.
  - The coats of arms of Mexico, Spain and Portugal were rasterised at 12 pixels per icon-grid unit, reduced to icon paints, and retraced as flat shapes. Detail finer than that grid was dropped.
  - The 20% black hem is kept as one shared shape.
  - The art was rescaled from the 1000-unit canvas to Via-MX's 24-unit icon grid, and coordinates were rounded to one decimal place.

| Glyph | Flag | Emoji | Noto file |
| --- | --- | --- | --- |
| `mexican` | Mexico 🇲🇽 | U+1F1F2 U+1F1FD | `third_party/region-flags/waved-svg/emoji_u1f1f2_1f1fd.svg` |
| `italian` | Italy 🇮🇹 | U+1F1EE U+1F1F9 | `third_party/region-flags/waved-svg/emoji_u1f1ee_1f1f9.svg` |
| `japanese` | Japan 🇯🇵 | U+1F1EF U+1F1F5 | `third_party/region-flags/waved-svg/emoji_u1f1ef_1f1f5.svg` |
| `indian` | India 🇮🇳 | U+1F1EE U+1F1F3 | `third_party/region-flags/waved-svg/emoji_u1f1ee_1f1f3.svg` |
| `thai` | Thailand 🇹🇭 | U+1F1F9 U+1F1ED | `third_party/region-flags/waved-svg/emoji_u1f1f9_1f1ed.svg` |
| `spanish` | Spain 🇪🇸 | U+1F1EA U+1F1F8 | `third_party/region-flags/waved-svg/emoji_u1f1ea_1f1f8.svg` |
| `french` | France 🇫🇷 | U+1F1EB U+1F1F7 | `third_party/region-flags/waved-svg/emoji_u1f1eb_1f1f7.svg` |
| `greek` | Greece 🇬🇷 | U+1F1EC U+1F1F7 | `third_party/region-flags/waved-svg/emoji_u1f1ec_1f1f7.svg` |
| `korean` | South Korea 🇰🇷 | U+1F1F0 U+1F1F7 | `third_party/region-flags/waved-svg/emoji_u1f1f0_1f1f7.svg` |
| `chinese` | China 🇨🇳 | U+1F1E8 U+1F1F3 | `third_party/region-flags/waved-svg/emoji_u1f1e8_1f1f3.svg` |
| `vietnamese` | Vietnam 🇻🇳 | U+1F1FB U+1F1F3 | `third_party/region-flags/waved-svg/emoji_u1f1fb_1f1f3.svg` |
| `middle-eastern` | Lebanon 🇱🇧 | U+1F1F1 U+1F1E7 | `third_party/region-flags/waved-svg/emoji_u1f1f1_1f1e7.svg` |
| `turkish` | Turkey 🇹🇷 | U+1F1F9 U+1F1F7 | `third_party/region-flags/waved-svg/emoji_u1f1f9_1f1f7.svg` |
| `scottish` | Scotland 🏴󠁧󠁢󠁳󠁣󠁴󠁿 | U+1F3F4 tag sequence GB-SCT | `third_party/region-flags/waved-svg/emoji_u1f3f4_e0067_e0062_e0073_e0063_e0074_e007f.svg` |
| `british` | United Kingdom 🇬🇧 | U+1F1EC U+1F1E7 | `third_party/region-flags/waved-svg/emoji_u1f1ec_1f1e7.svg` |
| `american` | United States 🇺🇸 | U+1F1FA U+1F1F8 | `third_party/region-flags/waved-svg/emoji_u1f1fa_1f1f8.svg` |
| `peruvian` | Peru 🇵🇪 | U+1F1F5 U+1F1EA | `third_party/region-flags/waved-svg/emoji_u1f1f5_1f1ea.svg` |
| `portuguese` | Portugal 🇵🇹 | U+1F1F5 U+1F1F9 | `third_party/region-flags/waved-svg/emoji_u1f1f5_1f1f9.svg` |

## Apache License 2.0

This is the licence referred to by both Noto Emoji sections above.

```text

                                 Apache License
                           Version 2.0, January 2004
                        http://www.apache.org/licenses/

   TERMS AND CONDITIONS FOR USE, REPRODUCTION, AND DISTRIBUTION

   1. Definitions.

      "License" shall mean the terms and conditions for use, reproduction,
      and distribution as defined by Sections 1 through 9 of this document.

      "Licensor" shall mean the copyright owner or entity authorized by
      the copyright owner that is granting the License.

      "Legal Entity" shall mean the union of the acting entity and all
      other entities that control, are controlled by, or are under common
      control with that entity. For the purposes of this definition,
      "control" means (i) the power, direct or indirect, to cause the
      direction or management of such entity, whether by contract or
      otherwise, or (ii) ownership of fifty percent (50%) or more of the
      outstanding shares, or (iii) beneficial ownership of such entity.

      "You" (or "Your") shall mean an individual or Legal Entity
      exercising permissions granted by this License.

      "Source" form shall mean the preferred form for making modifications,
      including but not limited to software source code, documentation
      source, and configuration files.

      "Object" form shall mean any form resulting from mechanical
      transformation or translation of a Source form, including but
      not limited to compiled object code, generated documentation,
      and conversions to other media types.

      "Work" shall mean the work of authorship, whether in Source or
      Object form, made available under the License, as indicated by a
      copyright notice that is included in or attached to the work
      (an example is provided in the Appendix below).

      "Derivative Works" shall mean any work, whether in Source or Object
      form, that is based on (or derived from) the Work and for which the
      editorial revisions, annotations, elaborations, or other modifications
      represent, as a whole, an original work of authorship. For the purposes
      of this License, Derivative Works shall not include works that remain
      separable from, or merely link (or bind by name) to the interfaces of,
      the Work and Derivative Works thereof.

      "Contribution" shall mean any work of authorship, including
      the original version of the Work and any modifications or additions
      to that Work or Derivative Works thereof, that is intentionally
      submitted to Licensor for inclusion in the Work by the copyright owner
      or by an individual or Legal Entity authorized to submit on behalf of
      the copyright owner. For the purposes of this definition, "submitted"
      means any form of electronic, verbal, or written communication sent
      to the Licensor or its representatives, including but not limited to
      communication on electronic mailing lists, source code control systems,
      and issue tracking systems that are managed by, or on behalf of, the
      Licensor for the purpose of discussing and improving the Work, but
      excluding communication that is conspicuously marked or otherwise
      designated in writing by the copyright owner as "Not a Contribution."

      "Contributor" shall mean Licensor and any individual or Legal Entity
      on behalf of whom a Contribution has been received by Licensor and
      subsequently incorporated within the Work.

   2. Grant of Copyright License. Subject to the terms and conditions of
      this License, each Contributor hereby grants to You a perpetual,
      worldwide, non-exclusive, no-charge, royalty-free, irrevocable
      copyright license to reproduce, prepare Derivative Works of,
      publicly display, publicly perform, sublicense, and distribute the
      Work and such Derivative Works in Source or Object form.

   3. Grant of Patent License. Subject to the terms and conditions of
      this License, each Contributor hereby grants to You a perpetual,
      worldwide, non-exclusive, no-charge, royalty-free, irrevocable
      (except as stated in this section) patent license to make, have made,
      use, offer to sell, sell, import, and otherwise transfer the Work,
      where such license applies only to those patent claims licensable
      by such Contributor that are necessarily infringed by their
      Contribution(s) alone or by combination of their Contribution(s)
      with the Work to which such Contribution(s) was submitted. If You
      institute patent litigation against any entity (including a
      cross-claim or counterclaim in a lawsuit) alleging that the Work
      or a Contribution incorporated within the Work constitutes direct
      or contributory patent infringement, then any patent licenses
      granted to You under this License for that Work shall terminate
      as of the date such litigation is filed.

   4. Redistribution. You may reproduce and distribute copies of the
      Work or Derivative Works thereof in any medium, with or without
      modifications, and in Source or Object form, provided that You
      meet the following conditions:

      (a) You must give any other recipients of the Work or
          Derivative Works a copy of this License; and

      (b) You must cause any modified files to carry prominent notices
          stating that You changed the files; and

      (c) You must retain, in the Source form of any Derivative Works
          that You distribute, all copyright, patent, trademark, and
          attribution notices from the Source form of the Work,
          excluding those notices that do not pertain to any part of
          the Derivative Works; and

      (d) If the Work includes a "NOTICE" text file as part of its
          distribution, then any Derivative Works that You distribute must
          include a readable copy of the attribution notices contained
          within such NOTICE file, excluding those notices that do not
          pertain to any part of the Derivative Works, in at least one
          of the following places: within a NOTICE text file distributed
          as part of the Derivative Works; within the Source form or
          documentation, if provided along with the Derivative Works; or,
          within a display generated by the Derivative Works, if and
          wherever such third-party notices normally appear. The contents
          of the NOTICE file are for informational purposes only and
          do not modify the License. You may add Your own attribution
          notices within Derivative Works that You distribute, alongside
          or as an addendum to the NOTICE text from the Work, provided
          that such additional attribution notices cannot be construed
          as modifying the License.

      You may add Your own copyright statement to Your modifications and
      may provide additional or different license terms and conditions
      for use, reproduction, or distribution of Your modifications, or
      for any such Derivative Works as a whole, provided Your use,
      reproduction, and distribution of the Work otherwise complies with
      the conditions stated in this License.

   5. Submission of Contributions. Unless You explicitly state otherwise,
      any Contribution intentionally submitted for inclusion in the Work
      by You to the Licensor shall be under the terms and conditions of
      this License, without any additional terms or conditions.
      Notwithstanding the above, nothing herein shall supersede or modify
      the terms of any separate license agreement you may have executed
      with Licensor regarding such Contributions.

   6. Trademarks. This License does not grant permission to use the trade
      names, trademarks, service marks, or product names of the Licensor,
      except as required for reasonable and customary use in describing the
      origin of the Work and reproducing the content of the NOTICE file.

   7. Disclaimer of Warranty. Unless required by applicable law or
      agreed to in writing, Licensor provides the Work (and each
      Contributor provides its Contributions) on an "AS IS" BASIS,
      WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or
      implied, including, without limitation, any warranties or conditions
      of TITLE, NON-INFRINGEMENT, MERCHANTABILITY, or FITNESS FOR A
      PARTICULAR PURPOSE. You are solely responsible for determining the
      appropriateness of using or redistributing the Work and assume any
      risks associated with Your exercise of permissions under this License.

   8. Limitation of Liability. In no event and under no legal theory,
      whether in tort (including negligence), contract, or otherwise,
      unless required by applicable law (such as deliberate and grossly
      negligent acts) or agreed to in writing, shall any Contributor be
      liable to You for damages, including any direct, indirect, special,
      incidental, or consequential damages of any character arising as a
      result of this License or out of the use or inability to use the
      Work (including but not limited to damages for loss of goodwill,
      work stoppage, computer failure or malfunction, or any and all
      other commercial damages or losses), even if such Contributor
      has been advised of the possibility of such damages.

   9. Accepting Warranty or Additional Liability. While redistributing
      the Work or Derivative Works thereof, You may choose to offer,
      and charge a fee for, acceptance of support, warranty, indemnity,
      or other liability obligations and/or rights consistent with this
      License. However, in accepting such obligations, You may act only
      on Your own behalf and on Your sole responsibility, not on behalf
      of any other Contributor, and only if You agree to indemnify,
      defend, and hold each Contributor harmless for any liability
      incurred by, or claims asserted against, such Contributor by reason
      of your accepting any such warranty or additional liability.

   END OF TERMS AND CONDITIONS

   APPENDIX: How to apply the Apache License to your work.

      To apply the Apache License to your work, attach the following
      boilerplate notice, with the fields enclosed by brackets "[]"
      replaced with your own identifying information. (Don't include
      the brackets!)  The text should be enclosed in the appropriate
      comment syntax for the file format. We also recommend that a
      file or class name and description of purpose be included on the
      same "printed page" as the copyright notice for easier
      identification within third-party archives.

   Copyright [yyyy] [name of copyright owner]

   Licensed under the Apache License, Version 2.0 (the "License");
   you may not use this file except in compliance with the License.
   You may obtain a copy of the License at

       http://www.apache.org/licenses/LICENSE-2.0

   Unless required by applicable law or agreed to in writing, software
   distributed under the License is distributed on an "AS IS" BASIS,
   WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   See the License for the specific language governing permissions and
   limitations under the License.
```

## SIL Open Font License 1.1

This is the licence referred to by the typeface section above. It is copied unchanged from the licence file shipped with the font packages.

```text
This Font Software is licensed under the SIL Open Font License, Version 1.1.
This license is copied below, and is also available with a FAQ at:
https://scripts.sil.org/OFL


-----------------------------------------------------------
SIL OPEN FONT LICENSE Version 1.1 - 26 February 2007
-----------------------------------------------------------

PREAMBLE
The goals of the Open Font License (OFL) are to stimulate worldwide
development of collaborative font projects, to support the font creation
efforts of academic and linguistic communities, and to provide a free and
open framework in which fonts may be shared and improved in partnership
with others.

The OFL allows the licensed fonts to be used, studied, modified and
redistributed freely as long as they are not sold by themselves. The
fonts, including any derivative works, can be bundled, embedded, 
redistributed and/or sold with any software provided that any reserved
names are not used by derivative works. The fonts and derivatives,
however, cannot be released under any other type of license. The
requirement for fonts to remain under this license does not apply
to any document created using the fonts or their derivatives.

DEFINITIONS
"Font Software" refers to the set of files released by the Copyright
Holder(s) under this license and clearly marked as such. This may
include source files, build scripts and documentation.

"Reserved Font Name" refers to any names specified as such after the
copyright statement(s).

"Original Version" refers to the collection of Font Software components as
distributed by the Copyright Holder(s).

"Modified Version" refers to any derivative made by adding to, deleting,
or substituting -- in part or in whole -- any of the components of the
Original Version, by changing formats or by porting the Font Software to a
new environment.

"Author" refers to any designer, engineer, programmer, technical
writer or other person who contributed to the Font Software.

PERMISSION & CONDITIONS
Permission is hereby granted, free of charge, to any person obtaining
a copy of the Font Software, to use, study, copy, merge, embed, modify,
redistribute, and sell modified and unmodified copies of the Font
Software, subject to the following conditions:

1) Neither the Font Software nor any of its individual components,
in Original or Modified Versions, may be sold by itself.

2) Original or Modified Versions of the Font Software may be bundled,
redistributed and/or sold with any software, provided that each copy
contains the above copyright notice and this license. These can be
included either as stand-alone text files, human-readable headers or
in the appropriate machine-readable metadata fields within text or
binary files as long as those fields can be easily viewed by the user.

3) No Modified Version of the Font Software may use the Reserved Font
Name(s) unless explicit written permission is granted by the corresponding
Copyright Holder. This restriction only applies to the primary font name as
presented to the users.

4) The name(s) of the Copyright Holder(s) or the Author(s) of the Font
Software shall not be used to promote, endorse or advertise any
Modified Version, except to acknowledge the contribution(s) of the
Copyright Holder(s) and the Author(s) or with their explicit written
permission.

5) The Font Software, modified or unmodified, in part or in whole,
must be distributed entirely under this license, and must not be
distributed under any other license. The requirement for fonts to
remain under this license does not apply to any document created
using the Font Software.

TERMINATION
This license becomes null and void if any of the above conditions are
not met.

DISCLAIMER
THE FONT SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO ANY WARRANTIES OF
MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT
OF COPYRIGHT, PATENT, TRADEMARK, OR OTHER RIGHT. IN NO EVENT SHALL THE
COPYRIGHT HOLDER BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY,
INCLUDING ANY GENERAL, SPECIAL, INDIRECT, INCIDENTAL, OR CONSEQUENTIAL
DAMAGES, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING
FROM, OUT OF THE USE OR INABILITY TO USE THE FONT SOFTWARE OR FROM
OTHER DEALINGS IN THE FONT SOFTWARE.
```
