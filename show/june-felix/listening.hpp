#pragma once
#include "dressing.hpp"

namespace jf {
// The wall behind June on the morning reverses. The cabinet is a low
// sliding-door unit so the chair and the aisle both stay clear. The
// individual record spines catch broken vertical bands of window light.
struct Listening : Craft {
    using Craft::Craft;
    Paint veneer{0x975d39,WOOD,.418f},dark{0x512f28,WOOD,.53f},
          deck{0xb2895a,BRASS,.54f},cloth{0x997c5d,CLOTH,.74f},
          grey{0x303137,STEEL,.449f},vinyl{0x1b1c22,GLAZE,.307f};
    static Frame centre(){return Frame{{-379,0,4350}}.turn(Y,pi);}
    void pressings(V base,int count,uint32_t seed){
        Dice d{seed};
        static constexpr unsigned cover[]={0x773021,0x4b3946,0x346765,0xb49970,
            0xb8603d,0x263548,0xe2c79f,0x844c2c,0x1a3653,0xd39357,0x405359};
        float x=0;
        for(int i=0;i<count;i++){
            auto sleeve=Paint(cover[int(d()*11)%11],PAPER,.63f);
            float w=d()<.31f?9.5f:d.range(4.67f,7.4f);
            float h=d.range(298,314);
            bool lean=i>=count-5;
            if(i==count-5)x+=54;
            Scope s(g,Frame{base+X*x+Z*d.range(-7,7)}.turn(Z,lean?.148f:.002f*d.sym()));
            box({w*.5f,h*.5f,0},{w,h,311},0,sleeve);
            box({w*.5f,h,0},{w*.46f,1,303},0,linen);
            for(float y:{21.f,h-25}){
                box({w*.5f,y,156},{w*.86f,d.range(5,21),1},0,linen);
                box({w*.5f,y+14,156},{w*.92f,2,.74f},0,brass);
            }
            box({w*.5f,h*.679f,156},{w*.48f,d.range(62,103),1},0,sleeve.tint(.63f));
            x+=w+1.19f;
        }
    }
    void deckPlayer(){
        Scope place(g,Frame{{107,702,-8}}.turn(Y,-.014f));
        for(float x:{-183.f,183.f})for(float z:{-122.f,122.f})
            cylinder({x,0,z},24,13,grey,13,2);
        box({0,35,0},{458,51,372},9,veneer,2);
        box({0,62,0},{449,6,364},3,grey,2);
        V hub={-41,65,0};
        cylinder(hub,151,23,nickel,43,4);
        band(hub+Y*9,151,2,grey,43,5);
        cylinder(hub+Y*22,151,6,vinyl,46);
        cylinder(hub+Y*28,147,2.4f,vinyl,50,.57f);
        for(float r:{58.f,72.f,109.f,134.f})
            band(hub+Y*30.1f,r,.57f,grey,44,5);
        cylinder(hub+Y*30,48,1,coral,31);
        band(hub+Y*31,38,1,linen,29,5);
        cylinder(hub+Y*30,4,13,nickel,15);
        cylinder({157,64,-113},31,59,nickel,23,3);
        band({157,82,-113},31,4,grey,22,6);
        g.curve({Q{159,119,-156,6},Q{159,123,-91,6},Q{156,124,63,6},
                 Q{146,121,83,6},Q{133,116,107,6}},nickel,19,9);
        cylinder({153,65,34},7,56,grey,11,2);
        box({134,114,112},{24,16,36},4,carbon);
        box({134,104,117},{12,8,22},2,coral);
        cylinder({-201,63,155},11,13,brass,15,2);
        for(float z:{55.f,144.f})box({196,68,z},{11,9,53},3,nickel);
    }
    void receiver(){
        Scope s(g,Frame{{0,414,162}});
        box({0,72,-133},{421,129,301},8,carbon);
        box({0,72,17},{425,133,13},3,deck);
        box({0,104,25},{386,37,8},2,night);
        for(int i=0;i<36;i++){
            float x=i*9.f-157;
            box({x,108,29.5f},{1,9.f+(i%4==0)*8,1},0,linen);
        }
        box({51,104,30},{2,26,1},0,coral);
        for(int i=0;i<6;i++){
            float x=-159+44.f*i;
            stud({x,50,23},15,13,i<4?nickel:carbon);
            box({x,59,36},{1.8f,8,1},0,ink);
        }
        stud({153,47,23},31,22,nickel,26);
        stud({153,47,44},26,4,deck);
        stud({150,66,48},3,2,ink);
    }
    void cabinet(){
        Scope wall(g,centre());
        for(float x:{-883.f,-233.f,273.f,883.f}){
            for(float z:{-147.f,147.f}){
                Scope leg(g,Frame{{x,169,z}}.turn(Z,x>0?.084f:-.084f).turn(X,z>0?-.063f:.063f));
                spin({},{{0,-169},{13,-169},{28,-9},{31,0},{0,0}},dark,12);
                band({0,-149,0},16,2,deck,12,5);
            }
        }
        box({0,181,0},{1951,61,447},9,dark);
        box({0,215,0},{1975,29,464},6,veneer);
        box({0,677,0},{1997,50,477},9,veneer,2);
        box({0,437,-216},{1906,446,30},3,dark);
        for(float x:{-970.f,-515.f,-232.f,232.f,617.f,970.f})
            box({x,440,0},{32,425,442},5,veneer);
        pressings({-933,230,11},39,31062);
        pressings({263,230,11},29,6791);
        box({0,402,0},{438,26,432},3,veneer);
        receiver();
        // Paper jacket stack in the centre cubby.
        for(int i=0;i<5;i++){
            Scope book(g,Frame{{11,243+27.f*i,44}}.turn(Y,.04f*cosf(i*2.41f)));
            box({0,0,0},{329,24,253},4,i%2?crock:linen);
            box({0,0,127},{296,7,2},1,oak);
        }
        for(float x:{-370.f,785.f}){
            float width=x<0?253:339;
            box({x,438,206},{width,417,38},6,dark);
            int n=int(width/14);
            for(int i=0;i<n;i++)
                box({x+14*(i-(n-1)*.5f),438,227},{10,411,15},4,veneer.tint(.896f+.086f*sinf(i*.84f)));
            stud({x+width*.36f,462,238},17,12,brass);
        }
        deckPlayer();
        {
            Scope radio(g,Frame{{-662,702,-2}}.turn(Y,.095f));
            box({0,159,0},{273,317,224},11,walnut,2);
            box({0,161,112},{247,292,16},7,cloth);
            for(int i=0;i<38;i++)box({6.f*i-111,161,120.6f},{2,271,2},.81f,cloth.tint(.792f));
            box({59,52,123},{61,23,4},3,brass);
        }
        Dressing(g).books({455,702,-81},7,81104);
        {
            Scope picture(g,Frame{{-341,702,3}}.turn(X,-.126f).turn(Y,-.173f));
            Dressing(g).frame({0,134,0},247,268,PHOTO,walnut);
            g.rod({0,144,-8},{0,11,-81},9,oak,7);
        }
        plant({833,702,7},1.34f,1,3117);
    }
    // A rubber tree, with separate stems and ribs. The heavier blades
    // bow below their petioles as they get farther from the crown.
    void ficus(V root,float size,uint32_t seed){
        Scope corner(g,Frame{root,X*size,Y*size,Z*size});
        Paint pot{0xb55d45,GLAZE,.473f},soil{0x302527};
        spin({},{{0,0},{139,0},{151,12},{197,244},{208,249},{211,289},
                 {206,299},{193,300},{189,285},{182,261},{0,256}},pot,36);
        band(Y*262,211,5,linen);band(Y*276,211,2,linen);
        cylinder(Y*255,181,10,soil,28);
        Dice d{seed};
        for(int stem=0;stem<3;stem++){
            float theta=stem*2.4f+.25f;
            V outward={sinf(theta),0,cosf(theta)};
            float height=stem==0?1260.f:stem==1?871.f:1012.f;
            auto path=[&](float t){
                return Y*(261+t*height)+outward*(44+t*118)+V{36*sinf(t*5.28f),0,41*sinf(6.28f*t+theta)};
            };
            g.tube(23,10,[&](float t){return four(path(t),mix(14.f,3.f,t));},dark,X);
            for(int i=0;i<12;i++){
                float f=.266f+i*.063f;
                float a=2.4f*i+theta+.18f*d.sym();
                V rad={sinf(a),0,cosf(a)},across={cosf(a),0,-sinf(a)};
                float tilt=.51f*f+d.range(-.25f,.45f);
                V o=path(f),p=o+rad*d.range(38,93)+Y*55;
                g.rod(o,p,3.7f,Paint(0x667443),7);
                float w=d.range(45,76),L=d.range(149,294)*(1.17f-.3f*f);
                float twist=d.sym()*.47f;
                auto paint=Paint(mix(rgb(0x235443),rgb(0x75934f),d()*.56f+f*.39f),LEAF,.47f);
                auto position=[&](float u,float t){
                    float bell=powf(std::max(0.f,sinf(t*pi)),.649f);
                    float banana=tilt*L*t-146*(1-f*.72f)*t*t;
                    float y=banana+bell*(16*u*u+12*t*cosf(11*t)*u+u*w*twist);
                    return p+rad*(t*L)+across*(w*u*bell)+Y*y;
                };
                g.patch(8,10,[&](float u,float t){
                    float x=u*2-1;
                    V s=position(x,t);
                    float vein=1+.17f*bell(x/.19f);
                    return Vertex(s,paint.tint(vein*(.838f+.23f*t)),Q{x,t,0,0});
                },false,-1);
                g.tube(10,5,[&](float t){return four(position(0,t)+Y,.6f+1.91f*(1-t));},paint.tint(1.42f));
            }
        }
    }
    void green(){
        ficus({-1619,0,3821},1.08f,8771);
    }
};
} // namespace jf
