#pragma once
#include "../interior.hpp"
#include "edit.hpp"

namespace jf::curtain {
// Copper and painted timber atop two stone consoles. The slim sill has
// a clear line to the pavement, unlike the full-depth drip ledges along
// the rest of the facade. Local +z is out towards the street.
struct Oriel : Interior {
    using Interior::Interior;
    Paint verdigris{0x3f685f,GLAZE,.37f},oxide{0x314642,GLAZE,.42f},
          bath{0xdcc8aa,WALL,.715f},copper{0xb47641,BRASS,.37f};
    void console(float side){
        Scope corbel(g,Frame{{side*726,-257,0}});
        box({0,82,150},{263,136,301},5,bath.tint(.91f));
        box({0,1,162},{229,35,331},6,bath);
        box({0,13,193},{224,32,288},3,bath.tint(.84f));
        box({0,-218,51},{153,502,103},4,bath);
        box({0,-456,74},{189,90,152},7,bath);
        box({0,-498,86},{203,22,171},5,bath.tint(.8f));
        g.patch(8,39,[&](float u,float v){
            float angle=v*pi*.5f;
            float r=281+3*sinf(u*6*pi);
            return Vertex(V{152*u-76,-342+r*sinf(angle),361-r*cosf(angle)},bath);
        });
        for(float d:{-1.f,1.f}){
            g.tube(44,8,[&](float v){
                float angle=v*pi*.5f;
                return Q{d*76,-342+277*sinf(angle),361-277*cosf(angle),14};
            },bath.tint(.94f),X);
            g.patch(4,33,[&](float u,float v){
                float angle=v*pi*.5f;
                return Vertex(V{d*76,-342+280*sinf(angle),56+(305-280*cosf(angle))*u},bath,Q{},d*X);
            });
        }
        box({0,-33,212},{161,83,294},4,bath);
    }
    void build(){
        Scope outside(g,Frame{{-750,0,front}}.turn(Y,pi));
        for(float s:{1.f,-1.f}){
            console(s);
            box({s*947,1262,11},{114,2671,704},6,blue);
            box({s*994,1230,189},{89,2610,407},4,verdigris);
            box({s*956,1311,360},{158,2616,72},5,oxide);
            box({s*944,1337,389},{103,2661,57},6,verdigris);
            box({s*944,1640,419},{63,1230,13},3,oxide);
            box({s*942,1640,427},{9,1149,8},2,copper);
            for(float y:{192.f,870.f,2332.f,2475.f}){
                box({s*949,y,375},{189,78,126},4,verdigris);
                box({s*949,y+33,388},{205,32,127},4,copper);
                box({s*949,y-44,379},{152,21,112},4,oxide);
            }
            // A short ledge for the two potted plants at each return.
            box({s*777,898,201},{212,32,148},3,putty);
            box({s*802,869,206},{162,34,121},2,verdigris);
            // Returns inside the room.
            box({s*890,68,2},{38,133,698},4,putty);
            box({s*897,1482,16},{31,2270,677},6,blue);
            box({s*866,1409,-288},{26,2147,34},3,putty);
        }
        box({1136,68,-357},{425,133,52},4,putty);
        box({0,-57,90},{1964,109,491},1,floor);
        box({0,2640,143},{2001,85,598},2,putty);
        box({0,2387,286},{1876,223,168},4,verdigris);
        for(float y:{2287.f,2412.f,2536.f}){
            box({0,y,216},{2086,67,482},6,oxide);
            box({0,y+23,348},{2122,33,259},5,verdigris);
            box({0,y+29,478},{2126,15,8},1,copper);
        }
        for(int n=-13;n<=13;n++)box({n*72.f,2472,419},{44,71,89},5,verdigris);
        box({0,2650,216},{2179,201,476},8,oxide);
        box({0,2759,203},{2214,61,536},6,copper);
        box({0,2791,222},{2231,21,509},4,verdigris);
        // Raised panel spandrel. Cap the outer face at z = -2988
        // immediately under the hands. Set the foot molding farther out.
        box({0,390,304},{1922,968,48},6,verdigris);
        for(float u:{-603.f,0.f,603.f}){
            box({u,480,323},{586,694,31},5,oxide);
            box({u,480,341},{522,643,17},3,verdigris);
            for(float d:{-1.f,1.f}){
                box({u+d*231,480,351},{12,591,7},2,oxide);
                box({u,480+d*291,351},{474,12,7},2,oxide);
            }
            // A low-relief eight-petalled copper rosette.
            stud({u,487,349},83,8,oxide,32);
            stud({u,487,356},22,14,copper,24);
            for(int k=0;k<8;k++){
                Scope bloom(g,Frame{{u,487,357}}.turn(Z,k*pi*.25f));
                g.oval({0,67,2},{15,34,9},verdigris.tint(1.19f),12,6);
                g.oval({0,141,2},{7,7,5},copper,8,5);
            }
        }
        box({0,855,319},{1887,52,58},3,oxide);
        box({0,887,309},{1873,23,67},3,copper);
        box({0,905,299},{1889,17,71},3,verdigris);
        box({0,60,363},{2052,121,121},6,oxide);
        box({0,18,364},{2121,36,135},6,copper);
        box({0,-66,203},{2187,110,489},7,bath);
        box({0,-151,207},{2122,73,451},4,bath.tint(.872f));
    }
};
} // namespace jf::curtain
