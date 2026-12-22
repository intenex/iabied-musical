#pragma once
// The playhouse: boards, a gilded arch, the red house curtain, footlights and the front row of the stalls.
// Millimetres. The curtain hangs at z=560, the arch at z=820, the lip of the stage is at z=1560. x is the actors' left.
#include "flats.hpp"

namespace jf::numbers {
// How far something has come in: 0 away, 1 on its mark, with a little give as it lands.
inline float enter(float t,float at,float dur=.6f,float bounce=.09f){
    float u=(t-at)/dur;if(u<=0)return 0;
    if(u<1)return smooth(u)*(1-0*bounce);
    float v=(u-1)*dur;return 1-bounce*sinf(v*17)*expf(-v*6.5f)*.35f;
}
inline float leave(float t,float at,float dur=.5f){float u=sat((t-at)/dur);return u*u;}
inline float beatPop(float t,float at,float size=.22f){float u=t-at;return u<0?0:size*expf(-u*7)*cosf(u*21);}

struct Theatre {
    static constexpr float ARCH=2620,HIGH=3280,CURTAIN=560,LIP=1560;
    V velvet=rgb(0x7a1019),gold=rgb(0xc9963c);
    static void boards(Mesh& g){
        Dice d{4711};d();
        for(int i=0;i<44;i++){
            float x=(i-22)*172.f,tone=.80f+.34f*d();
            V wood=V{.158f,.074f,.034f}*tone;
            float seam=1400*d()-200;
            for(int part:{0,1}){
                float z0=part?seam:-2900,z1=part?LIP:seam-3;
                if(z1-z0<30)continue;
                g.patch(2,14,[&](float u,float t){
                    float px=x+(u-.5f)*168.5f,z=mix(z1,z0,t);
                    return Vertex(V{px,-1.4f*sq(2*u-1),z},Paint(wood,WOOD,.36f),Q{z*.9f+i*977,px,0,0},Y);
                });
            }
        }
        // The front of the stage: a panelled fascia and a brass rail.
        g.patch(60,6,[&](float u,float t){return Vertex(V{(u-.5f)*7600,-t*560,LIP+4},Paint(V{.075f,.034f,.022f},WOOD,.5f),Q{u*7600,t*560,0,0},Z);});
        g.rod({-3800,2,LIP},{3800,2,LIP},9,Paint(0xb98a3c,BRASS,.3f),12);
        for(int i=-7;i<7;i++){
            Scope panel(g,Frame{{i*480.f+240,-300,LIP+10}});
            for(int s:{-1,1}){g.rod({s*200.f,-190,0},{s*200.f,190,0},7,Paint(0xc9963c,MATTE,.36f),8);g.rod({-200,s*190.f,0},{200,s*190.f,0},7,Paint(0xc9963c,MATTE,.36f),8);}
        }
    }
    void arch(Mesh& g)const{
        Paint gilt(gold*.72f,MATTE,.34f),deep(V{.17f,.028f,.03f},MATTE,.6f);
        auto tex=[](V p){return Q{p.x+p.z,p.y,1,0};};
        for(int s:{-1,1}){
            // Fluted column on a plinth.
            Scope at(g,Frame{{s*(ARCH+240.f),0,820}});
            g.patch(120,30,[&](float u,float t){float a=u*tau,r=172*(1-.07f*t)+7*fabsf(sinf(a*12));V p{r*sinf(a),330+t*(HIGH-720),r*cosf(a)};return Vertex(p,gilt,tex(p));},true);
            for(auto [y,r,h]:{std::tuple{0.f,250.f,210.f},std::tuple{205.f,226.f,60.f},std::tuple{262.f,205.f,70.f},std::tuple{HIGH-400,205.f,60.f},std::tuple{HIGH-345,232.f,110.f},std::tuple{HIGH-240,262.f,80.f}})
                g.patch(64,8,[&,y=y,r=r,h=h](float u,float t){float a=u*tau;float q=r*(1+.04f*sinf(t*pi));q=t<.08f?r*.86f+t*r*1.75f:t>.92f?r*.86f+(1-t)*r*1.75f:q;V p{q*sinf(a),y+t*h,q*cosf(a)};return Vertex(p,gilt,tex(p));},true);
            for(int j=0;j<16;j++){float a=j*tau/16;g.curve({Q{160*sinf(a),HIGH-470,160*cosf(a),20},Q{200*sinf(a),HIGH-400,200*cosf(a),32},Q{262*sinf(a),HIGH-350,262*cosf(a),20},Q{236*sinf(a),HIGH-385,236*cosf(a),10}},gilt,12,8);}
            // The house wall beyond it.
            g.patch(6,12,[&](float u,float t){V p{s*(230.f+u*2600),t*5200-300,-30+u*160};return Vertex(p,deep,Q{},V{-s*.06f,0,1});},false,float(s));
        }
        // Entablature.
        for(auto [y,h,z]:{std::tuple{HIGH-170,70.f,980.f},std::tuple{HIGH-100,300.f,930.f},std::tuple{HIGH+190,90.f,1010.f},std::tuple{HIGH+275,60.f,1060.f}})
            g.patch(90,8,[&,y=y,h=h,z=z](float u,float t){V p{(u-.5f)*2*(ARCH+560),y+t*h,z+20*sinf(t*pi)};return Vertex(p,gilt,tex(p));});
        g.patch(4,4,[&](float u,float t){return Vertex(V{(u-.5f)*9000,HIGH+330+t*2600,900},deep,Q{},Z);});
        for(int i=-11;i<=11;i++){Scope boss(g,Frame{{i*245.f,HIGH+45,962}});
            for(int j=0;j<8;j++){float a=j*tau/8;g.oval({44*cosf(a),44*sinf(a),0},{25,25,17},gilt,12,8);}g.oval({0,0,8},{26,26,22},gilt,14,10);}
        {   // Laughing and weeping masks over a cartouche.
            Scope top(g,Frame{{0,HIGH+110,1090}});
            g.oval({0,0,0},{430,250,70},gilt,48,20);g.oval({0,0,30},{372,204,62},Paint(V{.20f,.03f,.035f},MATTE,.5f),48,20);
            for(int s:{-1,1}){
                Scope m(g,Frame{{s*140.f,0,92}}.turn(Z,-s*.16f).turn(Y,s*.12f));
                g.oval({0,0,0},{100,128,46},gilt,36,24);
                for(int e:{-1,1})g.curve({Q{e*20.f,26,43,8},Q{e*40.f,s>0?42.f:20.f,42,15},Q{e*64.f,s>0?26.f:34.f,33,8}},Paint(0x160a08),12,8,Z,.5f);
                float w=s>0?1:-1;g.curve({Q{-46,-36-w*2,38,8},Q{0,-46-w*20,46,19},Q{46,-36-w*2,38,8}},Paint(0x160a08),16,10,Z,.5f);
            }
        }
    }
    // Swags across the top, always in place.
    void valance(Mesh& g,float t)const{
        constexpr int N=5;float w=2*(ARCH+60)/N;
        for(int i=0;i<N;i++){
            float x0=-(ARCH+60)+i*w;
            auto at=[&](float u,float v){
                float sag=sinf(pi*u),drop=(210+430*v*powf(sag,.8f)+150*v);
                float fold=sinf(v*22-2.4f*cosf(2*pi*u))*26*sag*(.3f+.7f*v)+6*sinf(t*.9f+i+3*v)*v;
                return V{x0+u*w,HIGH+80-drop,760+34*sinf(pi*v)+fold+46*sag*v};
            };
            g.patch(54,44,[&](float u,float v){return Vertex(at(u,v),Paint(velvet*.92f,VELVET,.9f),Q{u*w,v*640,1,0});},false,-1);
            g.tube(54,7,[&](float u){return four(at(u,1)+Z*6,10);},Paint(gold,BRASS,.42f));
            for(int j=0;j<58;j++){V p=at((j+.5f)/58,1);g.rod(p,p-Y*(66+5*sinf(j*2.1f)),4.4f,Paint(gold*(.82f+.2f*(j&1)),BRASS,.5f),5);}
            if(i){Scope k(g,Frame{{x0,HIGH-140,850}});
                for(int j=0;j<3;j++)g.curve({Q{0,20,0,16},Q{(j-1)*70.f,-60,18,30},Q{(j-1)*88.f,-250,8,38},Q{(j-1)*60.f,-340-20.f*(j&1),2,20}},Paint(velvet*.9f,VELVET,.9f),22,12,Z,.5f);
                g.oval({0,14,20},{52,52,34},Paint(gold,BRASS,.4f),20,12);}
        }
    }
    // The house curtain. open: 0 shut, 1 gathered at the sides; asked for at earlier times for the hem, which trails.
    template<class F> void curtain(Mesh& g,float t,F open,float part=0)const{
        for(int s:{-1,1}){
            float shut=ARCH+130,bunch=560;
            auto at=[&](float u,float v){
                float o=open(t-.16f*(1-v)-.10f*u);
                float w=mix(shut,bunch,o);
                float x=(shut-w)+u*w; // from the leading edge outwards
                // A performer slipping through the middle.
                x+=part*150*expf(-u*7)*bell((v-.28f)/.42f);
                float depth=mix(58,118,o);
                float ph=u*tau*11.5f+.7f*sinf(u*19);
                float swell=1+.18f*sinf(t*.7f+u*5);
                float z=CURTAIN+depth*swell*(sinf(ph)*.8f+.25f*sinf(2.03f*ph+1))+12*sinf(t*.55f+3*u+2*v)*(1-v)+40*(s>0?.5f:-.5f)*expf(-u*22);
                z-=(open(t-.05f)-open(t-.21f))*260*(1-v)*0;
                return V{s*x,18+v*(HIGH+40),z};
            };
            g.patch(420,34,[&](float u,float v){
                V p=at(u,v);
                float valley=.5f+.5f*sinf(u*tau*11.5f+.7f*sinf(u*19));
                return Vertex(p,Paint(velvet*(.46f+.62f*valley),VELVET,.92f),Q{u*4200,v*3300,1,0});
            },false,float(s));
            g.patch(420,2,[&](float u,float v){V p=at(u,.030f+.022f*v);return Vertex(p+Z*7,Paint(gold*.8f,BRASS,.5f),Q{u*4200,v*70,0,0});},false,float(s));
            for(int j=0;j<230;j++){V p=at((j+.5f)/230,.028f)+Z*7;g.rod(p,V{p.x,14,p.z},5.6f,Paint(gold*(.72f+.22f*(j%3==0)),BRASS,.55f),5);}
        }
    }
    // Side curtains and a border, so nobody sees the bricks.
    static void legs(Mesh& g,V colour=V{.055f,.012f,.018f}){
        for(int s:{-1,1})for(int k=0;k<3;k++){
            float x=2280+90*k,z=-160-620.f*k;
            g.patch(60,8,[&](float u,float v){return Vertex(V{s*(x+u*1900),v*4300,z+34*sinf(u*tau*7+k)},Paint(colour,VELVET,.94f),Q{u*1900,v*4300,1,0});},false,float(s));
        }
        for(int k=0;k<3;k++)g.patch(90,4,[&](float u,float v){return Vertex(V{(u-.5f)*6400,2960+80*k*0+v*1500,-100-620.f*k+26*sinf(u*tau*17+k)},Paint(colour,VELVET,.94f),Q{u*6400,v*1500,1,0});});
    }
    static void footlights(Mesh& g,float glow){
        for(int i=-7;i<=7;i++){
            if(i==0)continue;
            Scope at(g,Frame{{i*330.f,0,LIP-46}});
            g.patch(18,12,[&](float u,float v){float a=(u-.5f)*pi*1.05f,b=v*pi*.5f;return Vertex(V{74*sinf(a)*cosf(b*.72f),8+86*sinf(b),58*cosf(a)*cosf(b*.72f)},Paint(0xb98a3c,BRASS,.34f),Q{});},false);
            float k=.04f+glow;
            g.oval({0,34,6},{17,24,17},Paint(V{1.0f,.62f,.27f}*k,LAMP,.4f),16,12);
        }
    }
    // Hats and shoulders in the stalls, dark against the light.
    static void stalls(Mesh& g,float beat,float excite=.3f){
        Dice d{88};d();
        for(int row=0;row<2;row++)for(int i=-7;i<=7;i++){
            float r1=d(),r2=d(),r3=d(),r4=d();
            float bob=excite*10*sinf(pi*beat+r4*tau);
            V p{i*430.f+(row?215:0)+60*(r1-.5f),-330-120.f*row+70*(r2-.5f)+bob,LIP+900+row*620.f};
            Scope at(g,Frame{p}.turn(Z,.05f*sinf(pi*.5f*beat+r1*7)*excite).turn(Y,pi+.4f*(r3-.5f)));
            Paint dark(V{.010f,.008f,.012f},MATTE,.9f);
            g.oval({0,0,0},{88,112,98},dark,24,16);g.oval({0,-250,0},{225,170,130},dark,28,16);
            int hat=int(r2*4);
            if(hat==0){g.patch(24,4,[&](float u,float v){float a=u*tau;return Vertex(V{94*sinf(a),62+v*165,100*cosf(a)},dark);},true);g.patch(24,2,[&](float u,float v){float a=u*tau;return Vertex(V{94*v*sinf(a),227,100*v*cosf(a)},dark);},true);g.oval({0,64,0},{142,9,150},dark,28,6);}
            if(hat==1){g.oval({0,70,-8},{104,84,110},dark,24,12);g.oval({0,62,0},{140,12,146},dark,28,6);}
            if(hat==2){g.oval({0,86,20},{190,20,170},dark,28,8);g.oval({30,120,30},{84,52,76},dark,18,10);for(int k=0;k<3;k++)g.curve({Q{60,120,40,16},Q{110,210+30.f*k,50,24},Q{60+50.f*k,260,90,6}},dark,12,6);}
            if(hat==3){g.oval({0,84,52},{58,52,52},dark,16,10);g.oval({0,20,20},{96,104,104},dark,18,12);}
        }
    }
};

// ---------------------------------------------------------------- hand props
struct Props {
    // Something gripped in a fist: x runs from the little finger to the thumb, z along the fingers.
    static Frame grip(const Pose& p,int hand,float scale=1){
        const Frame& w=p.bone[hand?WRIST_R:WRIST_L];float s=hand?1:-1;
        V o=w.at(V{0,-31,82}*scale);
        return {o,w.x*s,w.y*s,w.z};
    }
    // The Debunker's rubber stamp, held like a gavel with the face on the little-finger side.
    static void stamp(Mesh& g,Frame at){
        Scope s(g,at);
        Paint wood(0x8a4a24,WOOD,.35f),brass(0xc9963c,BRASS,.3f);
        g.tube(24,18,[&](float t){float x=mix(-120.f,86.f,t);float r=15+10*bell((t-.98f)/.10f)+5*bell((t-.30f)/.16f);return Q{x,0,0,r*root(sat((1-t)*18))*root(sat(t*40+.2f))+.1f};},wood);
        g.rod({-122,0,0},{-104,0,0},31,brass,24);
        for(int k=0;k<2;k++){
            float x0=k?-178:-160,x1=k?-160:-122,a=k?84:92,b=k?52:60;
            Paint p=k?Paint(0x8f1f1d,CLOTH,.7f):wood;
            for(int f:{-1,1}){
                g.patch(2,2,[&](float u,float v){return Vertex(V{mix(x0,x1,u),f*b,(v-.5f)*2*a},p,Q{u*40,v*180,0,0},Y*float(f));},false,-float(f));
                g.patch(2,2,[&](float u,float v){return Vertex(V{mix(x0,x1,u),(v-.5f)*2*b,f*a},p,Q{u*40,v*120,0,0},Z*float(f));},false,float(f));
            }
            for(float x:{x0,x1})g.patch(2,2,[&](float u,float v){return Vertex(V{x,(u-.5f)*2*b,(v-.5f)*2*a},p,Q{u*120,v*180,0,0},X*(x==x0?-1.f:1.f));},false,x==x0?-1.f:1.f);
        }
    }
    static void catEars(Mesh& g,Frame skull,float droop,V colour){
        Scope s(g,skull);
        g.tube(40,8,[&](float t){float a=mix(-1.45f,1.45f,t);return Q{112*sinf(a),24+104*cosf(a),-6,4.6f};},Paint(0x201a1c,CLOTH,.6f));
        for(int e:{-1,1}){
            Scope ear(g,Frame{{e*62.f,112,-6}}.turn(Z,-e*(.36f+1.0f*droop)).turn(X,.15f*droop));
            for(int in:{0,1})g.patch(18,10,[&](float u,float t){
                float a=(u-.5f)*pi*(in?.8f:2),w=(in?25:36)*(1-powf(t,1.5f)),h=(in?66:84)*t;
                return Vertex(V{w*sinf(a),h+(in?4:0),(in?6.f:0.f)+w*(in?.22f:.42f)*cosf(a)},Paint(in?rgb(0xe8a6a0):colour,in?CLOTH:VELVET,.85f),Q{u*90,t*80,3,0});
            },!in);
        }
    }
    static void bulb(Mesh& g,V at,float glow,float size=1){
        g.rod(at+Y*(70*size),at+Y*2600,3.2f,Paint(0x1a1412),6);
        g.tube(10,18,[&](float t){return four(at+Y*(size*mix(38.f,78.f,t)),size*(17-4*t));},Paint(0xb98a3c,BRASS,.35f));
        V hot=V{1.0f,.66f,.30f}*(.03f+glow);
        g.patch(24,18,[&](float u,float t){float a=u*tau,b=t*pi;float r=46*sinf(b)*(1-.42f*ss(.62f,1,t));return Vertex(at+size*V{r*sinf(a),-46*cosf(b)+2,r*cosf(a)},Paint(hot,LAMP,.2f),Q{u,t,0,0});},true);
    }
};
} // namespace jf::numbers
