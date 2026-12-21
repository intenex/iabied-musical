#pragma once
#include "geometry.hpp"

namespace jf {
// The rounded tip extends below the guide radius. Start the stroke
// when the pad reaches the top of the key. Distances in millimetres.
inline constexpr float keyStroke=.65f;
inline float keyDepth(float y){return std::clamp(16.02f-y,0.f,keyStroke);}
inline float keyTravel(const V (&pads)[5],float x,float z,float width,float height){
    float stroke=0;
    for(auto pad:pads){
        float edge=std::max(fabsf(x-pad.x)-width*.5f,fabsf(z-pad.z)-height*.5f);
        stroke=fmaxf(stroke,keyDepth(pad.y)*ss(.45f,-2,edge));
    }
    return stroke;
}

// Lay out the caps and the printed legends with the same pitch. Coordinates
// are millimetres in the laptop base. Z increases towards the trackpad.
template<class Emit> inline void keyboard(Emit put){
    struct Key {const char *text;float width=1;};
    auto row=[&](int n,std::initializer_list<Key> keys){
        float sum=0;
        for(auto k:keys)sum+=k.width;
        float x=-145;
        for(auto k:keys){
            float width=290*k.width/sum;
            put(n,x+width*.5f,n==0?-79.5f:-62+20.f*(n-1),width-2.43f,n?17.54f:12.76f,k.text);
            x+=width;
        }
    };
    row(0,{{"esc",1.4f},{"F1"},{"F2"},{"F3"},{"F4"},{"F5"},{"F6"},{"F7"},{"F8"},
           {"F9"},{"F10"},{"F11"},{"F12"},{"lock",1.2f}});
    row(1,{{"`"},{"1"},{"2"},{"3"},{"4"},{"5"},{"6"},{"7"},{"8"},{"9"},{"0"},{"-"},{"="},{"delete",1.66f}});
    row(2,{{"tab",1.51f},{"Q"},{"W"},{"E"},{"R"},{"T"},{"Y"},{"U"},{"I"},{"O"},{"P"},{"["},{"]"},{"\\"}});
    row(3,{{"caps",1.77f},{"A"},{"S"},{"D"},{"F"},{"G"},{"H"},{"J"},{"K"},{"L"},{";"},{"'"},{"return",1.92f}});
    row(4,{{"shift",2.31f},{"Z"},{"X"},{"C"},{"V"},{"B"},{"N"},{"M"},{","},{"."},{"/"},{"shift",2.38f}});
    row(5,{{"fn"},{"ctrl"},{"alt"},{"cmd",1.3f},{"",5.21f},{"cmd",1.3f},{"alt"},{"<"},{"^"},{">"}});
}
} // namespace jf
