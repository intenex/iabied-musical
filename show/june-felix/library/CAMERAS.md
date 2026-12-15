# June and Felix camera tracks

Use these moves with the apartment, the street and the harbour. Each of
the 37 films has its own landscape and portrait path. All use the same
world coordinates as the two Blender projects. The performance stays
in the same place while you switch cameras.

## Find a shot

Open **Shots.csv** to find a film, a camera and a shot. Each row gives
the lens setup at the middle frame, along with the path to the complete
track. **first** and **last** are the inclusive picture numbers in the
individual movie. **frame** starts at zero in each movie. The two
orientations use the same time base, 30 fps, with square pixels.

**blender_frame** is the frame number in the full Apartment.blend
timeline for films 00 through 19 and all the side conversations.
The silent curtain call, 20, starts a new timeline in Send-off.blend.
For a project built from a selection, take the first frame of a film
from its Scene list and add **frame**. **shot** starts at one in
each film. Split the camera animation when this number changes.

## Set up a camera

* **eye** and **aim** use metres, right-handed coordinates and Z up.
  Place the camera at eye and point the local negative Z axis at aim.
* To recover the orientation, normalise eye minus aim to get the back
  vector. Compute right as the normalised cross product of world up
  and back. The initial up vector is back crossed with right.
  Apply **roll_rad** around the camera's positive local Z axis.
* Use a horizontal film gate with **sensor_width_mm** even when working
  in portrait. Set the focal length to **focal_length_mm**. Landscape
  is 16∶9. Portrait is 9∶16.
* Set the focus plane to **focus_m**. The subject can be in front
  of or behind the aim point. **f_stop** gives the equivalent aperture
  in Blender with a nine-bladed iris. The native renderer uses its own
  optical filter. Begin with a centred shutter of 0.42 frames, or 151.2
  degrees. Keep the exposure inside each cut. In Blender the first frame
  exposes forward, the last backward, for half the usual duration. The
  shutter narrows briefly as the swifts pass the lens in the send-off.
* **clock_hours** gives the local time in decimal hours relative to
  midnight. Add 24 to negative values to read the previous evening.
  **exposure** is the renderer's linear gain. Zero denotes a blackout.
  Further lighting, surface and colour decisions live in the set files
  and the film shaders.

## Match a moving background

Import the silent movie from the same camera and match its frame zero
to the first picture in your composition. The source contains the
original cuts. Disable retiming, frame blending and automatic reframing.
Keep the scene at 30 fps. A 4K landscape frame is 3840 × 2160, portrait
2160 × 3840. The HD versions are half that width and height.

The table records the centre of the shutter. Interpolate only within
a shot. A cut is instantaneous. The film's lighting and motion blur
already appear in the rendered background.
