#pragma once
#include "geometry.hpp"

// The complexion of the two leads, designed rather than measured. A face has one skin colour, and a few
// broad, soft, symmetrical variations on it. Nothing here may be strong enough to be seen as a patch:
// light and shadow belong to the lights. All positions are millimetres on the resting face.
namespace jf::pigment {
constexpr float BLUSH=.58f;                // the apple of the cheek
constexpr float NOSE=.58f;                  // the tip of the nose
constexpr float SOCKET=.55f;                // the thin skin round the eye
constexpr float TIRED=.28f;                 // under the eye: she has two jobs, he has a two-year-old's hours
constexpr V WARM{.086f,-.140f,-.104f};      // what blood does to a skin colour

// lift: how far a smile has carried the apple of the cheek up the face.
inline V tone(bool man,float x,float y,float eyeX,float tipY,float lift){
    float a=fabsf(x);
    float apple=bell((a-(man?39.f:35.f))/(man?18.f:18.5f),(y+(man?33.f:29.f)-2.f*lift)/(man?13.f:14.5f))*ss(70.f,44.f,a);   // never out to the temple
    float tip=bell(x/12.5f,(y-tipY-.5f)/9.5f);
    float lid=bell((a-eyeX)/20.f,(y-11.f)/7.5f);
    float under=bell((a-eyeX+3.f)/16.f,(y+13.5f)/4.6f);
    // The planes that face the room are a shade lighter than the ones that turn away.
    float front=bell(a/35.f,(y-44.f)/24.f)+.55f*bell(a/9.f,(y+10.f)/22.f)+.45f*bell(a/16.f,(y+92.f)/11.f);
    float side=ss(46.f,74.f,a);
    float lip=bell(a/19.f,(y+48.f)/5.f);
    return 1.f+(man?.74f:1.f)*BLUSH*(1.f+.12f*lift)*WARM*apple
              +(man?.80f:1.f)*NOSE*WARM*tip
              -SOCKET*V{.050f,.092f,.090f}*lid
              -TIRED*(man?.8f:1.f)*V{.052f,.078f,.052f}*under
              +V{.030f,.034f,.036f}*front
              -V{.030f,.042f,.046f}*side
              +V{.012f,-.010f,-.006f}*lip;
}
} // namespace jf::pigment
