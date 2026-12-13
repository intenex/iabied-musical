#pragma once
#include "craft.hpp"
#include "performance.hpp"

namespace jf {
struct Props : Craft {
    using Craft::Craft;
    void document(bool opening){
        for(float s:{1.f,-1.f}){
            g.patch(28,20,[&](float u,float v){
                float x=210*(u-.5f)*s,y=297*v;
                float curl=1.58f*sq(x/105.f)-.5f+2*sq(v-.45f)*sinf(.02f*x);
                auto paper=Paint(0xfffaef,PAPER,.69);
                paper.kind=PRINT;
                return Vertex(V{x,y,curl+.18f*s},paper,paperUV(s>0?OFFER:opening?TERMS:COVER,u,v,1));
            });
        }
    }
    void crate(){
        auto kraft=Paint(0xc48b59,PAPER),inside=kraft.tint(.72f);
        box({0,7,0},{360,14,280},2,kraft);
        for(float s:{-1.f,1.f}){
            box({s*177.3f,111,0},{5.4f,218,267},1.27,kraft);
            box({0,111,s*136.9f},{360,218,6.2f},1.18,kraft.tint(.943));
            box({0,168,s*131.8f},{346,98,5},1.4,inside);
            box({0,218.8f,s*136.9f},{357,1.6f,4},.34,inside);
            box({s*177.3f,219.6f,0},{3,1.5f,260},.4,inside);
            box({0,12,s*140.2f},{48,23,.57f},0,Paint(0xb07a54,GLAZE,.44));
        }
        box({0,75,0},{343,123,256},6,inside.tint(.6f));
        plant({-98,134,-39},.94f);
        {
            Scope frame(g,Frame{{-39,132,78}}.turn(Z,-.19).turn(X,.10));
            box({0,87,0},{148,187,21},3,Paint(0x38516a,CLOTH));
            box({1,88,0},{148,181,18},2,Paint(0xf9ebc4,PAPER));
            for(int i=0;i<18;i++){
                Scope t(g,Frame{{-73,i*9.f+15,0}}.turn(X,0));
                band({},14,1.03,brass,10,5);
            }
            box({51,87,10.3f},{5,185,1.6},.34,ochre);
            for(int j=0;j<3;j++){
                V a={-128.f+12*j,-24,-8},b=a+V{-39.f+j*8,196.f-j*15,29};
                g.rod(a,b,4.6f,j==0?coral:carbon);
                g.rod(b-unit(b-a)*20,b,5.1,brass);
            }
        }
        // A folded charcoal fleece. The rolled edges are separate layers
        // with a slightly irregular hem and a little ribbed zipper tape.
        auto fleece=Paint(0x423e43,CLOTH,.9);
        Scope t(g,Frame{{89,145,-23}}.turn(Y,-.03));
        for(int i=0;i<3;i++){
            float y=23+i*40.f;
            g.patch(44,14,[&](float u,float v){
                float a=tau*u;
                auto soft=[](float x){return copysignf(powf(fabsf(x),.5f),x);};
                float x=soft(sinf(a)),h=soft(cosf(a));
                float z=228*(v-.5f);
                float rip=2.1f*sinf(4*a+v*4+i)+1.9f*sinf(a*8-v*2);
                V p={(74-i)*x+rip*.6f,y+22*h+11*(1-x*x)+rip,z};
                return Vertex(p,fleece.tint(.87f+.08f*i),Q{u*357,z,0,0});
            },true);
            for(float s:{-1.f,1.f}){
                box({1,y+6,s*110},{136,32,18},8.5f,fleece.tint(.8f),2);
                g.curve({Q{-68,y+1,s*111,3.4},Q{0,y+14,s*114,4},Q{57,y+4,s*110,2}},fleece.tint(1.26f),12);
            }
        }
        g.curve({Q{-26,121,110,3},Q{-26,138,94,4},Q{-26,141,-75,4},Q{-26,127,-108,4}},iron,32,7);
        box({-26,138,84},{14,5,21},1.9,nickel);
    }
    void mug(Paint paint,bool coffee){
        spin({},{{0,0},{29,0},{33,.5f},{37,4},{39,11},{40.7f,95},{40,99},{38,100},{36,99},{35,96},{34,15},{30,11},{0,11}},paint,48);
        band({0,99,0},38,1.14,paint.tint(1.16f),48);
        band({0,5,0},36,.67,paint.tint(.78f));
        g.curve({Q{-38,79,0,10},Q{-59,81,0,7},Q{-70,71,0,6.7f},Q{-72,53,0,6.5f},Q{-62,33,0,6.8f},Q{-36,24,0,9}},paint,30,14);
        if(coffee){
            spin({},{{34.6f,78},{33,76},{0,76}},Paint(0x3e2219,GLAZE,.13f),48);
            band({0,76,0},33.8,.89,Paint(0xaf7640,GLAZE,.42f));
            Dice r{25};
            for(int i=0;i<23;i++){
                float a=r.range(.3,1.6),s=r.range(.35,1.46);
                g.oval({(32-s)*sinf(a),76,(32-s)*cosf(a)},V{1,.5f,1}*s,Paint(0x945938,GLAZE,.21f),7,4);
            }
        }
    }
    void tumbler(const Action& a){
        // The clear wall, water surface and caustic are resolved by the lens
        // pass against the opaque image. Only the ice and rolled lip are solids.
        Paint sheen(0xa4c0ce,STEEL,.115);
        band({0,114,0},37.1f,.76f,sheen,54,8);
        band({0,2,0},32.5f,.67f,sheen.tint(.67f),54,8);
        if(a.ice>0){
            float k=.4f+.6f*a.ice;
            Frame f=Frame{{7*k,72+2*cosf(a.time*1.14f),-3}}.turn(Y,.48f+.1f*sinf(a.time*.76f)).turn(Z,.4f).turn(X,.24f);
            Scope s(g,f);
            box({},vec(27*k),5,Paint(0xbeeff4,ICE,.16),4);
        }
    }
    void phone(const Action& a){
        box({0,4.5f,0},{74,9,155},4.4f,iron,2);
        box({-17,-1,-52},{27,3,32},1.4f,carbon,2);
        for(int k=0;k<2;k++){
            Scope s(g,Frame{{-19,-3,k*13.f-59}}.turn(X,pi));
            cylinder({},5.1f,1.2,night);
        }
        {
            Scope s(g,Frame{{0,9.07f,0}}.turn(X,-pi*.5));
            card({},68,147,a.clock>=3.62f?CHAT:FEED,a.phone?.85f:.016f);
        }
    }
    void sandwich(){
        auto slice=[&](float y){
            box({0,y,0},{121,16,110},6.7,Paint(0xac5720,BREAD),3);
            box({0,y+1,0},{116,15,105},6.3,Paint(0xf7c785,BREAD),3);
            box({0,y+6,0},{111,5,99},2.3,Paint(0xffdd9e,BREAD),2);
        };
        slice(8);
        {
            Scope s(g,Frame{{0,18,0}}.turn(Y,.15f));
            box({},{111,4,104},1.6,Paint(0xffb12f,GLAZE,.35));
            box({-2,5,0},{106,6,109},2.9,Paint(0xcd7157));
        }
        for(int i=0;i<4;i++){
            Scope leaf(g,Frame{{0,26,0}}.turn(Y,pi*.5f*i));
            g.patch(24,8,[&](float u,float t){
                float x=(u-.5f)*116;
                float y=t*(3*sinf(x*.36f+i)+2*sinf(x*.61f-t*6));
                return Vertex(V{x,y,t*(57+4*sinf(x*.19f+i))},Paint(0x7caa36,LEAF),Q{u,t,0,0});
            },false,-1);
        }
        Scope top(g,Frame{{1,0,1}}.turn(Y,-.035));slice(36);
    }
    void carton(){
        spin({},{{0,0},{46,0},{48,2},{52,108},{51,110},{49,107},{47,68},{0,68}},Paint(0xffdb98,PAPER),40);
        band({0,108,0},51,2.4f,coral);
        band({0,4,0},47,1.75,coral);
        g.patch(60,2,[&](float u,float t){
            float a=u*tau+pi*.5f;
            V dir={sinf(a),0,cosf(a)};
            return Vertex(dir*(48.4f+3.8f*t)+Y*(4+101*t),Paint(0xffffff,PRINT),paperUV(ICECREAM,u*2,t),dir);
        },true);
        Dice dice{20};
        for(int i=0;i<9;i++){
            float a=i*2.4f;
            g.oval({23*sinf(a),dice.range(68,81),21*cosf(a)},{22,21,22},Paint(0xffe6b3,MATTE),16,10);
        }
    }
    void spoon(){
        g.curve({Q{0,25,-89,5},Q{0,25,-75,7.4},Q{0,25,-33,5.8},Q{0,24,6,4},Q{0,19,38,4}},nickel,26,14,Y,.27);
        g.patch(28,12,[&](float u,float v){
            float a=u*tau;
            V p={18*sinf(a)*v,11+11*v*v,50+31*cosf(a)*v};
            return Vertex(p,nickel,Q{u,v,0,0});
        },true);
    }
    void kettle(){
        spin({},{{0,0},{86,0},{93,4},{99,22},{99,45},{96,68},{86,92},{73,112},{49,134},{45,136},{0,136}},teal,56);
        band({0,7,0},93,4,iron,48);
        spin({},{{0,135},{52,135},{53,140},{42,145},{0,148}},teal.tint(.91f),44);
        band({0,136,0},52,1.8,brass,48);
        g.oval({0,156,0},{18,14,18},carbon);
        {
        Scope arch(g,Frame{}.turn(Y,pi*.5f));
        g.curve({Q{0,91,-81,11},Q{0,188,-80,8},Q{0,248,-49,10},Q{0,260,0,11},Q{0,248,49,10},Q{0,188,80,8},Q{0,91,81,11}},iron,36,15);
        g.curve({Q{0,223,-67,12},Q{0,254,-40,14},Q{0,260,0,14},Q{0,254,40,14},Q{0,223,67,12}},carbon,25,12);
        }
        g.curve({Q{-69,47,0,32},Q{-103,80,0,24},Q{-128,134,0,18}},teal,20,20);
        Scope s(g,Frame{{-128,134,0}}.turn(Z,.44f));
        cylinder({},20,8,nickel);cylinder({0,8,0},15,8,carbon);
        band({0,4,0},19,2,brass);
    }
    void laptop(float screen){
        auto shell=Paint(0x929399,STEEL,.45);
        box({0,6,0},{320,12,230},5.7,shell,2);
        box({0,12,-24},{296,2,129},.7f,ink);
        for(int k=0;k<6;k++)for(int j=0;j<14;j++){
            if(k==5&&j>=4&&j<=9)continue;
            box({(j-6.5f)*20.7f,14,-77+k*20.f},{18,3,17},1.3,carbon);
        }
        box({0,14,23},{121,3,17},.98,carbon);
        box({0,12,74},{115,1,61},.38f,iron);
        box({0,12.7f,74},{113,1,59},.4f,shell);
        Scope lid(g,Frame{{0,21,-108}}.turn(X,1.57f-(screen>0?1.92f:0)));
        box({0,107,0},{320,218,9},4.45f,shell,2);
        box({0,108,4.5f},{314,207,2},.8,carbon);
        card({0,109,5.6f},297,184,MAIL,.035f+screen*.84f);
        stud({0,109,-5.3f},18,1,iron);
        stud({0,208,5.6f},1.9,1,night);
    }
    void build(const Action& a,bool opening=false,std::array<size_t,COUNT>* lengths=nullptr){
        for(int i=0;i<COUNT;i++){
            const auto& p=a.prop[i];if(!p.visible)continue;
            size_t start=g.v.size();
            Scope s(g,p.model);
            switch(i){
                case LETTER:document(opening);break;
                case BOX:crate();break;
                case TUMBLER:tumbler(a);break;
                case PHONE:phone(a);break;
                case SANDWICH:sandwich();break;
                case CARTON:carton();break;
                case SPOON:spoon();break;
                case KETTLE:kettle();break;
                case MUG:mug(coral,true);break;
                case MUG2:mug(teal,true);break;
                case LAPTOP:laptop(a.screen);break;
                case PLATE:
                    spin({},{{0,1},{64,1},{67,3},{94,9},{96,13},{94,14},{62,7},{0,7}},white,48);band({0,14,0},92,.8,teal,48);break;
            }
            if(lengths)(*lengths)[i]=g.v.size()-start;
            if(i==KETTLE&&p.model.o.z<-1100)
                for(size_t k=start;k<g.v.size();k++)g.v[k].p.w+=32;
        }
    }
};
} // namespace jf
