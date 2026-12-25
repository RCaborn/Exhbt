# Effect of raster angle on the tensile strength of FDM printed PLA

The objective was to find how much the direction of the printed lines changes the strength and stiffness of PLA parts.

Dog bone specimens (10 mm by 4 mm cross section, 50 mm gauge length) were printed flat at 100% infill with raster angles of 0, 45 and 90 degrees to the loading axis, three of each, from one spool. They were pulled to failure at 5 mm/min on the lab universal testing machine and I converted load and extension to engineering stress and strain.

| Raster | UTS (MPa) | SD | Modulus (GPa) |
|---|---|---|---|
| 0 | 52.9 | 1.4 | 2.97 |
| 45 | 39.3 | 2.6 | 2.71 |
| 90 | 29.7 | 1.5 | 2.65 |

The 0 degree specimens were strongest, and turning the lines across the load lost 44% of the strength. Stiffness fell too, but much less. The 0 degree bars also stretched furthest before breaking. Figure 3 shows the stress strain curves. The 90 degree breaks were clean, straight along a line between beads, which suggests the bond between lines gave way and not the filament.

One 45 degree specimen was noticeably weak and had a visible gap near the shoulder. Specimen 90-3 slipped at the start, so its curve is shifted to the right; I took modulus from the straight part so this has little effect, but it does inflate its extension.

Three specimens per angle is very few, and extension came from the crosshead, not an extensometer, so the modulus values are likely lower than the true ones. I would use an extensometer and print five of each next time.
