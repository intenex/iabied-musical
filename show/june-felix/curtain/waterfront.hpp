#pragma once
#include "../craft.hpp"

namespace jf::curtain {
// Heights are relative to the kitchen floor. Work in metres until the
// outer transform to keep parcels, bridge stations and waves legible.
struct Waterfront : Craft {
    using Craft::Craft;
    static constexpr float tide=-11.82f,quay=-9.61f,landing=-10.91f;
    Paint concrete{0x938780,WALL},paving{0x564c55,TILE},coping{0xcab59e,WALL},
        basalt{0x433c4a,TILE},green{0x335764,STEEL},alloy{0xbdb9ac,STEEL},
        wire{0x373848,STEEL},deck{0x386064,STEEL},lamp{0xffcb7d,LAMP},
        bronze{0xc6944b,BRASS},patina{0x59827d,STEEL},rust{0xb45638,STEEL},
        dark{0x2c2935,MATTE},masonry{0x834839,MATTE};

    Paint flint{0x646372,WALL},zinc{0x838d91,STEEL},jade{0x4f887f,STEEL},
        ivory{0xe0c7a3,WALL},rail{0x9ea39a,STEEL},brassLeaf{0xf5b357,BRASS};
};
} // namespace jf::curtain
