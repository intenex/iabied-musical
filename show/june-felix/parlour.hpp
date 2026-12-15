#pragma once
#include "craft.hpp"

namespace jf {
// The camera occasionally turns right back past the table. The return
// wall is a second, shallower bay. All lengths here are in millimetres.
// The bay is built facing local +Z, with a clear well behind the drapes.
// The city, daylight portal and brass lamp share these window coordinates.
struct Parlour : Craft {
    using Craft::Craft;
    static Frame bay(){return Frame{{2300,0,3325}}.turn(Y,-pi*.5f);}
    Paint paint{0xb0bcb8,GLAZE,.55f},slate{0x344557,GLAZE,.38f},
          binding{0x537483,CLOTH,.66f},blue{0x42586e,CLOTH,.66f},
          nap{0x41617a,CLOTH,.68f},twill{0x6a8794,CLOTH,.72f},
          bronze{0xa17b55,BRASS,.41f},linenBlue{0x90aabc,CLOTH,.78f};
    void recess(){
        // Keep the returns some distance behind the nose of the stool.
        // The low cross-rail sits above the back of the settee.
        Scope s(g,bay());
        for(float side:{-1.f,1.f}){
            float x=803*side;
            box({x,1545,10},{72,1480,40},5,paint);
            box({x+29*side,1546,26},{18,1484,23},5,paint);
            box({x-36*side,1540,-48},{29,1406,109},3,paint.tint(.86f));
            box({x-83*side,1544,-64},{68,1365,75},3,slate);
            box({x-108*side,1534,-28},{16,1368,19},4,slate.tint(1.44f));
        }
        box({0,835,33},{1769,58,282},9,paint,2);
        box({0,786,11},{1678,67,58},6,paint);
        box({0,2262,16},{1686,70,70},5,paint);
        box({0,2296,31},{1717,24,57},5,paint);
        for(float h:{888.f,1722.f,2201.f}){
            box({0,h,-56},{1486,54,78},4,slate);
            box({0,h+13,-22},{1458,14,18},3,slate.tint(1.28f));
        }
        for(float x:{-77.f,-35.f}){
            box({x,1544,-59},{36,1289,76},3,slate);
            box({x-12,1544,-21},{12,1289,15},3,slate.tint(1.36f));
        }
        // Casement fastener, trickle vent and the linen blind above it.
        stud({-36,1270,-12},16,28,bronze);
        g.curve({Q{-36,1271,16,8},Q{-20,1291,29,9},Q{51,1299,30,8},Q{62,1295,30,4}},brass,13,9);
        box({234,2215,5},{253,39,21},5,paint);
        for(int k=0;k<9;k++)box({137.f+k*24,2217,16},{16,3,1},.4,slate);
        box({0,2167,18},{1452,51,62},6,blue);
        for(int i=0;i<9;i++){
            float h=2145-13.8f*i;
            Scope shade(g,Frame{{0,h,16}}.turn(X,.18f+.036f*i));
            box({},{1469,4.3f,56},1.8f,linenBlue.tint(.73f+.06f*cosf(i*6.84f)));
        }
        box({0,2011,18},{1469,19,52},4,blue);
        for(float side:{-1.f,1.f}){
            for(float z:{-18.f,51.f})box({502*side,2089,z},{22,159,2},.8f,binding);
            float x=628.f+9.f*side;
            g.rod({x,2122,54},{x,1533+side*60,51},1.5f,linen,5);
            g.oval({x,1514+side*60,51},{6,19,6},oak,10,8);
        }
    }
    void curtains(){
        Scope s(g,bay());
        g.rod({-983,2354,144},{983,2354,144},14,bronze);
        for(float sign:{-1.f,1.f}){
            g.oval({sign*988,2354,144},vec(26),brass,16,10);
            stud({923*sign,2354,0},32,15,bronze);
            g.rod({923*sign,2354,13},{923*sign,2354,143},9,bronze);
            // The gather opens toward the hem and curves around the
            // corner of the sill. Use the actual fabric surface for the
            // felled seams, including the weighted tape at the bottom.
            auto point=[&](float u,float v){
                float drop=1-v;
                float w=sign<0?327.f:367.f;
                float angle=5.5f*tau*u+(.21f+.6f*u)*cosf(v*4.7f+u*3.1f+sign);
                float swell=bell((v-.173f)*7.6f);
                float x=sign*(902+19*drop-u*(w+64*drop)-8*sinf(angle)+26*sinf(v*4+u)*drop);
                float z=147+(29+22*drop)*cosf(angle)+7*sinf(2*angle-.32f)+38*swell+27*drop;
                float y=693+1628*v+drop*(6.5f*sinf(angle+.56f)+sign*9*u)
                          -13*v*sq(sinf(5*pi*u));
                return V{x,y,z};
            };
            g.patch(76,39,[&](float u,float v){
                float roll=1+.073f*ss(.948f,.977f,v)+.036f*ss(.041f,.011f,v);
                return Vertex(point(u,v),twill.tint(roll),Q{487*u,v*1650,-4000,0});
            },false,-sign);
            for(float v:{.012f,.042f,.971f})
                g.tube(71,5,[&](float u){return four(point(u,v)+Z*1.8f,2.2f);},binding,Y);
            g.tube(29,6,[&](float v){return four(point(.999f,v),4);},binding,X);
            for(int i=0;i<6;i++){
                V top=point(i*.2f,1);
                V o={top.x,2352,144};
                Scope ring(g,Frame{o}.turn(Z,pi*.5f));
                band({},24,3,brass,16,5);
                g.rod({-22,0,0},{-52,0,top.z-144},5,bronze,6);
            }
        }
    }

    // The cross-sections turn gently into a welt at the seam. The
    // cushions bulge between the corners and dimple at the tufting.
    void cushion(V radii,Paint m,float warp,bool tuft=false,bool cord=true){
        auto raised=[](float x,float e){return copysignf(powf(fabsf(x),e),x);};
        auto contour=[&](float u,float v){
            float a=tau*u,b=(v-.5f)*pi;
            float breadth=tuft?.383f:.263f;
            float x=raised(sinf(a),breadth)*raised(std::max(0.f,cosf(b)),breadth);
            float z=raised(cosf(a),breadth)*raised(std::max(0.f,cosf(b)),breadth);
            float y=raised(sinf(b),tuft?.628f:.396f);
            float strain=bell((v-.5f)/.362f);
            float ripple=sinf(a*11+y*.91f+warp)+.36f*sinf(29*a-2*y+.74f*warp);
            float dent=tuft?42*bell(x*3,z*3.65f):0;
            V p=radii*V{x,y,z};
            p.y-=y*(dent+2.36f*ripple*(1-strain));
            p.x+=.97f*ripple*x*strain;
            p.z+=1.55f*ripple*z*strain;
            p.y+=3.7f*x*z+1.76f*cosf(5.31f*z+warp);
            return p;
        };
        g.patch(64,22,[&](float u,float v){
            V pt=contour(u,v);
            return Vertex(pt,m.tint(.97f+.03f*sinf(u*11+warp)),four(pt));
        },true);
        if(cord)g.tube(88,7,[&](float t){
            return four(contour(t,.5f),tuft?3.7f:3.14f);
        },m.tint(1.19f),Y);
        if(tuft)g.oval({0,radii.y-42,0},{14,7,14},m.tint(.79f),16,9);
    }
    void settee(){
        Scope s(g,bay().offset({-39,0,529}));
        for(float side:{-1.f,1.f}){
            for(float fore:{-1.f,1.f}){
                Scope shoe(g,Frame{{side*853,139,fore*279}}.turn(Z,side*.117f).turn(X,-fore*.084f));
                spin({},{{0,-141},{21,-141},{37,0},{0,0}},walnut,13);
                band({0,-123,0},24,3,bronze,14,5);
            }
            box({873*side,428,0},{151,441,741},71,blue,4);
            box({873*side,604,0},{173,89,754},42,nap,3);
        }
        box({0,214,0},{1849,213,717},51,blue,3);
        box({0,136,0},{1855,55,726},24,blue.tint(.73f),2);
        box({0,538,-314},{1729,594,139},59,nap,3);
        for(float s:{-1.f,1.f}){
            {
                Scope c(g,Frame{{s*395,383,63}}.turn(Y,-s*.0054f));
                cushion({392,96,318},nap,1+s);
            }
            {
                Scope c(g,Frame{{s*391,654,-192}}.turn(X,1.35f).turn(Y,.019f*s));
                cushion({397,104,243},nap.tint(1.09f),9+s);
            }
        }
        auto scatter=[&](V p,float roll,float yaw,Paint m,float w,float h,float seed){
            Scope c(g,Frame{p}.turn(Y,yaw).turn(Z,roll).turn(X,1.239f));
            cushion({w,111,h},m,seed,true);
        };
        scatter(V{554,704,15},-.204f,-.359f,Paint(0xc67a40,CLOTH),221,216,5);
        scatter(V{251,629,104},.117f,.193f,Paint(0x669c99,CLOTH),205,155,4);
        scatter(V{-461,705,-19},.201f,.491f,Paint(0x244856,CLOTH),194,211,7);
        // A narrow woven throw, folded over the arm. Follow it around
        // the roll, over the seat and down the front, including tassels.

        // One cross section fits the outside, round top and inside of
        // the arm. Roll each warp yarn over its own radius at the front.
        vector<V> profile={V{-991,441,0},V{-971,577,0},V{-951,645,0},
            V{-891,656,0},V{-821,655,0},V{-779,621,0},V{-768,539,0},
            V{-719,497,0},V{-637,488,0},V{-553,490,0}};
        auto raw=[&](float u,float v){
            V p=spline(profile,u);
            V a=unit(spline(profile,u+.009f)-spline(profile,u-.009f));
            float wave=11.6f*sinf(21.1f*u-.68f*v+1.65f)
                       +5.4f*cosf(41*u+2*v)+1.91f*sinf(79*u-3*v);
            V up=unit(cross(Z,a));
            p+=up*(12+wave+6*cosf(11*u+7*v));
            float theta=std::clamp((v-.535f)*11.94f,0.f,pi*.5f);
            float rise=ss(.27f,.471f,u);
            float r=47+rise*12;
            float d=std::max(0.f,v-.535f-pi*.5f/11.94f);
            float fold=sinf(theta);
            float extra=ss(.563f,.784f,v);
            float fall=(v<.535f?(v-.535f)*864.f:0);
            float distance=462.f+1.77f*(p.y-244.f)+26*sinf(12*u+.5f);
            p.z=(343+fall)+r*fold+extra*(21+wave+8*sinf(8*u+5*v));
            p.y-=r*(1-cosf(theta))+d*distance;
            p.x-=16*extra+6*cosf(5*u+3*v)*extra;
            p.y+=(v-.5f)*6+4*sinf(19*u-5*v);
            return p;
        };
        auto oat=Paint(0xd2a26e,CLOTH);
        g.patch(78,51,[&](float u,float v){
            return Vertex(raw(u,v),oat,Q{u*747,v*939,-4900,0});
        },false,-1);
        for(float v:{.853f,.875f,.928f,.95f,.962f}){
            g.tube(79,6,[&](float u){return four(raw(u,v)+Z*2.14f,v<.94f?4.5f:2.4f);},blue);
        }
        for(float u:{0.f,1.f})g.tube(53,6,[&](float v){return four(raw(u,v),3.5f);},oat.tint(.84f),X);
        Dice d{4817};
        for(int k=0;k<54;k++){
            V p=raw((k+.5f)/54,1);
            V end=p+V{d.sym()*9,-d.range(47,74),d.sym()*8};
            g.curve({four(p,4.6f),four(p-Y*12,3.72f),four(end,2.45f)},oat.tint(d.range(.8f,1.02f)),6,6,Z);
        }
    }
    void standard(){
        Scope s(g,bay().offset({1090,0,613}));
        spin({},{{0,2},{174,2},{187,6},{186,22},{175,29},{65,43},{39,58},{34,81},
                 {23,89},{18,92},{15,1470},{0,1470}},bronze,29);
        for(float h:{86.f,151.f,1019.f,1267.f,1350.f})band(Y*h,h<99?29:17,4,brass);
        cylinder({0,107,0},18,885,walnut,18);
        // Pleated parchment between two bound rims. Calculate radiance
        // against the bulb inside the cone so that the pleats carry light.
        for(float h:{1284.f,1645.f})band(Y*h,h<1500?226:136,5,bronze,66);
        g.patch(116,17,[&](float u,float v){
            float a=tau*u;
            float crimp=.5f+.5f*cosf(58*a);
            float r=226-v*90+crimp*6;
            V pos={r*sinf(a),1284+361*v,r*cosf(a)};
            float power=.69f+1.36f*bell((v-.461f)/.397f)+.253f*crimp;
            return Vertex(pos,Paint(0xffd498,LAMP,power));
        },true);
        g.oval(Y*1420,{61,76,61},Paint(0xffda9b,LAMP,4.86f));
        g.rod({0,1280,0},{107,1280,0},3,brass);
        g.rod({106,1281,0},{106,1064,0},1.8f,bronze);
        g.oval({106,1058,0},{9,17,9},brass,12,8);
        g.curve({Q{0,13,0,4},Q{92,6,-242,4},Q{54,4,-389,4},
                 Q{26,4,-511,4},Q{16,31,-589,4},Q{16,146,-590,4}},carbon,17,5,X);
        box({16,149,-589},{83,105,34},7,paint);
        stud({16,149,-571},21,16,carbon);
    }
    void occasional(){
        Scope s(g,bay().offset({-1265,0,483}));
        for(int i=0;i<3;i++){
            Scope leg(g,Frame{}.turn(Y,tau*i/3.f));
            g.rod({0,0,188},{0,505,129},23,oak);
            g.rod({0,105,174},{147,105,-87},8,brass);
        }
        cylinder({0,487,0},234,41,honey,48,7);
        band({0,496,0},234,2,brass,48,6);
        {
            Scope p(g,Frame{{-38,528,27}}.turn(Y,.137f));
            for(int i=0;i<3;i++){
                Scope book(g,Frame{{i*5.f,i*31.f,0}}.turn(Y,i==1?.136f:-.081f));
                Paint m=i==0?crock:i==1?slate:binding;
                box({0,16,0},{231,25,154},3,linen);
                for(float y:{2.f,29.f})box({0,y,0},{237,4,163},1,m);
                box({0,15,79},{237,28,8},3,m);
                box({-31,15,83},{104,6,1},0,brass);
            }
        }
        plant({-52,621,32},1.131f,1,819);
    }
    void build(){
        recess(); curtains(); settee(); standard(); occasional();
    }
};
} // namespace jf
