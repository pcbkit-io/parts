# PCBKit Parts

Symbols, footprints and 3D models for KiCad 10, from chip resistors to whole development boards.

![A drawing sheet: an L298N motor driver board with its dimensions, from above and from the front, and six other parts of the library](docs/pcbkit_parts.png)

This is the component library of [PCBKit](https://pcbkit.io/?utm_source=parts_library), a workshop where
your AI agent designs electronic devices. PCBKit uses it in every design and maintains it.

The parts are described from their manufacturers' datasheets, and the 3D models are built from scratch. Boards
that follow a published design are listed with their authors in [BOARDS.md](BOARDS.md).

| | |
| --- | --- |
| Symbols | 29,864, each linked to its footprint and datasheet. Those of one orderable part also carry its manufacturer, part number and, where there is one, LCSC number |
| Footprints | 11,398 |
| 3D models | 11,423 STEP models with colours, compressed (`.stpZ`), which KiCad reads as they are |

Look through the parts and download single ones at [pcbkit-io.github.io/parts](https://pcbkit-io.github.io/parts/).
Their ratings and pinouts are at [pcbkit.io/parts](https://pcbkit.io/parts).

## Download a single KiCad part

| Part | KiCad files and dimensioned preview | Pinout and electrical specifications |
| --- | --- | --- |
| ESP32-S3-WROOM-1 | [Module footprints and symbols](https://pcbkit-io.github.io/parts/p/esp32_s3_wroom_1/) | [Check antenna and pin assignments](https://pcbkit.io/parts/esp32_s3_wroom_1?utm_source=parts_library) |
| RP2040 | [QFN-56 footprint and STEP model](https://pcbkit-io.github.io/parts/p/rp2040/) | [Check the RP2040 pinout](https://pcbkit.io/parts/rp2040?utm_source=parts_library) |
| BME280 | [LGA-8 footprint and symbol](https://pcbkit-io.github.io/parts/p/bme280/) | [Check sensor ratings](https://pcbkit.io/parts/bme280?utm_source=parts_library) |

Select the package that matches your exact part before downloading. A symbol file
(`.kicad_sym`) can contain several variants. For automatic footprint and model
links, install the full library below.

## Install in KiCad 10

You need KiCad 10 and about 3 GB of free disk space; the download is 1.3 GB.

1. In KiCad's main window open **Plugin and Content Manager** and press **Manage...**
2. Add this address and save:

   ```
   https://kicad.pcbkit.io/repository.json
   ```

3. Choose **PCBKit** in the list of repositories, open **Libraries**, press **Install** at PCBKit Parts, then
   **Apply Pending Changes**.

KiCad adds the library as `PCM_pcbkit` and offers new versions as they come out.

**From a file**: download
[pcbkit-library-0.2.0.zip](https://kicad.pcbkit.io/pcbkit-library-0.2.0.zip) and choose **Install from File...** in
the same window. Leave the archive packed.

**Without the 3D models**: PCBKit Parts Light, in the same list or
[as a file](https://kicad.pcbkit.io/pcbkit-library-light-0.2.0.zip), has all the symbols and footprints in a
download of 17 MB. Install one of the two, not both. If you want the models later, uninstall Light and install
PCBKit Parts: boards you have already made will find them.

<details>
<summary>With git</summary>

Close KiCad, then clone the library and link it into KiCad's folder for third-party libraries. KiCad finds
it there the next time it starts. Do this or the installation above, not both.

**macOS**

```sh
git clone --depth 1 https://github.com/pcbkit-io/parts.git ~/pcbkit-parts
cd ~/Documents/KiCad/10.0/3rdparty
mkdir -p symbols footprints 3dmodels
for each in symbols footprints 3dmodels; do ln -s ~/pcbkit-parts/$each $each/io_pcbkit_library; done
```

**Linux**: the same, with `cd ~/.local/share/kicad/10.0/3rdparty`.

**Windows**, in a Command Prompt:

```bat
git clone --depth 1 https://github.com/pcbkit-io/parts.git "%USERPROFILE%\pcbkit-parts"
cd /d "%USERPROFILE%\Documents\KiCad\10.0\3rdparty"
for %i in (symbols footprints 3dmodels) do (mkdir %i & mklink /J "%i\io_pcbkit_library" "%USERPROFILE%\pcbkit-parts\%i")
```

If there is no `3rdparty` folder, make it. If KiCad keeps it somewhere else, the path is
`KICAD10_3RD_PARTY` under **Preferences > Configure Paths**. The folder has to be named
`io_pcbkit_library`: the footprints look for their 3D models by that name.

To update, run `git pull` in the clone and restart KiCad. To remove the library, delete the three links.

</details>

## Use

In the Schematic Editor press **A** and search by part number (`ESP32-S3-WROOM-1`) or by what a part does
(`lithium charger`). The symbol brings its footprint, and the footprint its 3D model.

Before you order boards, check the pinout, the footprint and the exact order code against the
manufacturer's datasheet. Where the order of a part's pins could not be confirmed, the symbol's
description says `Pin order unconfirmed`.

## What is here

| Folder | Contents |
| --- | --- |
| `symbols/pcbkit.kicad_sym` | All symbols, in one library |
| `footprints/pcbkit.pretty/` | Footprints |
| `3dmodels/pcbkit.3dshapes/` | 3D models. To open one in a CAD program, unpack it first: `gunzip -c -S .stpZ part.stpZ > part.step` |

## Report a mistake

If you find a mistake, please [open an issue](https://github.com/pcbkit-io/parts/issues/new/choose) with the part
number and, if you can, the page of the datasheet that shows what is wrong. You can also ask for a part
that is missing.

The files here are generated from PCBKit's own part data, so a correction is made there and arrives with
the next version. For that reason pull requests that change them cannot be merged.

## Licence

The library is © 2026 Sergey Alekseev (PCBKit) and contributors, licensed under
[CC BY-SA 4.0](LICENSE-CC-BY-SA-4.0) with an exception for your own designs.

- **In your own device**: use any of it, in open or closed, personal or commercial products. You do not have
  to publish your design or credit us.
- **Sharing the library or its parts**, changed or not: credit PCBKit, link to the licence, say what you
  changed, and share under the same licence.
- **Boards designed by others** (Adafruit, Arduino, SparkFun and more) keep their authors' terms.
  [BOARDS.md](BOARDS.md) lists each with its author, licence and source.

[LICENSE.md](LICENSE.md) has the full terms. Manufacturer names and part numbers only identify the
parts. The library is provided as is, without warranty.
