# Homepage facial surface correction

Wave 126 surface work starts from wave 125's actual
`out/observatory-qa/one-hundred-twenty-fifth/canonical-desktop.jpg` and
`candidate-1-phone-request-held.jpg`. The adult lower cheek/jaw contains small
dark breaks; the child's peripheral lower face has similar breaks. Rendered
acceptance of the candidate belongs to the root browser review, not this
structural inspection.

## Structural diagnosis

The cheek, jaw, lip and upper-lid draws already share the same retained master
position, normal and vertex-color attributes. There is no independently floating
cheek layer to merge. The existing normal update operates on the complete master
index before the draw patches use that common normal field.

The defect was in the lateral grid mapping. Its spatial smoothstep pulled an
outer column inward faster than its neighbour. Near the lower jaw, horizontal
rows reversed their order, escaped the intended cranial width and reached the
clamped zero-depth branch of the facial surface. This creates backfacing/folded
triangles in the same locations as the visible edge breaks. It is a substantive
geometry defect regardless of the final lighting contribution to individual
pixels.

The correction keeps the existing crown/chin central compression, central
mouth/orbit/brow positions and exact outermost column. A continuous quadratic
lateral return reduces its slope to zero at that perimeter without reversing
the row. It preserves indexing, shared buffers, draw assignments, actor contact
and the existing expression deformation. It does not hide triangles, make skin
double-sided, add a new overlay or change shadow flags.

| Neutral structural witness | Adult baseline | Adult candidate | Child baseline | Child candidate |
| --- | ---: | ---: | ---: | ---: |
| Front body triangles inspected | 12,974 | 12,974 | 12,938 | 12,938 |
| Reversed XY winding, cross-product Z below -1e-9 | 80 | 0 | 100 | 0 |
| Maximum escape beyond analytic authored width | 2.923 mm | below 0.00004 mm | 6.897 mm | 0.6925 mm |

Baseline width escape uses 601 vertical by 401 horizontal analytic samples;
candidate escape uses the actual retained Float32 master vertices. The child's
remaining submillimetre escape is its preexisting actual outer column: the old
smoothstep stops just short of 1 at the child's smaller radius. Keeping that
column preserves its exact silhouette instead of silently shrinking it.
Across the dense sample, maximum candidate-to-baseline outer-column movement is
5.56e-17 metres (floating-point precision). Every sampled row remains ordered
and contained by that retained actual perimeter.

This witness addresses the neutral grid. A negative front-projected Z normal on
the animated jaw underside can be a legitimate consequence of mandibular
rotation, so this evidence does not claim that all projected triangles must
remain forward-facing in every expression. Existing animated orbital and lip
orientation tests remain in force; root review must inspect actual open-mouth
and held-concern frames.

## Separate material candidate

The skin material previously reused the pottery/paint `clayNoise` bump texture:
2,800 isolated tiny dots on a 128-pixel map. That texture is unrelated to skin
anatomy. Its removal is separate from the geometric repair and is not claimed
to be the proven cause of the visible jaw breaks.

Only the following skin response values change in `family-materials.ts`:

| Property | Adult before → after | Child before → after |
| --- | --- | --- |
| Ceramic grit bump | `clayNoise`, scale .00018 → none | `clayNoise`, scale .00016 → none |
| Roughness | .58 → .66 | .61 → .69 |
| Specular intensity | .44 → .36 | .42 → .34 |

The existing broad roughness map, skin base colors, specular tint, IOR,
clearcoat=0, lip response, hair response and prop materials stay the same. The
intent is a quieter, wider cheek reflection while retaining the existing moist
lip distinction. It is a material candidate until independent rendered review.

## Verification and retention

Pinned Node 22.23.0 with the existing `tsx` installation ran the new
`family-surface-geometry.test.ts` and the unchanged `family-face.test.ts` and
`family-face-detail.test.ts`: 26 tests passed. The dense test checks row order,
actual perimeter containment and unchanged central feature coordinates; the
indexed geometry test checks the real retained neutral front body and common
patch buffers. No build, typecheck or Git operation ran in the Dropbox source.

No intermediate files or dependency copies were created by this surface work.
Read-only inspection found the shared preview active; no running process,
release evidence, source asset or project output was removed. The retained
surface evidence consists of this document and the focused regression tests.
