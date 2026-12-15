#pragma once
#include "planter.hpp"
#include "oven.hpp"
#include "pavement.hpp"

namespace jf::curtain {
// A steel mixte, standing outside the bakery. The front sprocket is
// on the pavement side. The spokes cross on alternate flanges.
struct Bicycle : Craft {
    using Craft::Craft;
    Paint frame{0x93cbdc,GLAZE,.236},rim{0xc6c6bd,STEEL,.269f},
          steel{0x898885,STEEL,.322f},rubber{0x211f24,MATTE,.816},
          tan{0xc8a375,MATTE,.641},leather{0x94402a,MATTE,.48},
          oxide{0x7d6c61,STEEL,.46},dark{0x2c2a2a,STEEL,.697f},
          reverse{0xcb3128,GLAZE,.191f},opal{0xe9d9b7,GLAZE,.13f},
          flax{0xe6c088,WOOD,.623f},cane{0xb86e42,WOOD,.61f};
    static constexpr V rear{-554,337,0},front{556,337,0},
                       crank{-124,288,0},seat{-281,784,0},fork{403,749,0};
    void link(V a,V b,float r,Paint colour,int n=9){
        g.rod(a,b,r,colour,n);
    }
    void wheel(V hub){
        Scope spinAxis(g,Frame{hub}.turn(X,pi*.5f));
        size_t first=g.v.size();
        band({},318,22,rubber,67,14);
        for(float d:{-1.f,1.f})band({0,d*17,0},311,6,tan,69,6);
        for(size_t i=first;i<g.v.size();++i){
            auto& v=g.v[i];v.p.y=std::max(v.p.y,flagstone-1.1f);
        }
        spin({},{{304,-15},{306,-13},{304,14},{295,15},{284,7},{283,-6},{295,-15},{304,-15}},rim,61);
        cylinder({0,-55,0},19,110,steel,19,2);
        for(float s:{-1.f,1.f}){
            cylinder({0,s*38-4,0},36,8,steel,23,2);
            cylinder({0,s*66-8,0},14,16,rim,6,2);
            for(int i=0;i<18;i++){
                float angle=(i+.25f*s)*tau/18;
                float stagger=angle+(i%2?.759f:-.759f);
                V foot={sinf(angle)*29,s*37,cosf(angle)*29};
                V out={sinf(stagger)*287,0,cosf(stagger)*287};
                link(foot,out,1.1f,rim,5);
                link(out,mix(out,foot,.041f),2.219f,steel,5);
            }
        }
        Scope valve(g,Frame{}.turn(Y,hub.x<0?.44f:2.44f));
        link(Z*255,Z*286,3.8f,dark);
    }
    void mudguard(V hub,float a,float b){
        float side=hub.x<0?1:-1;
        Scope pivot(g,Frame{hub});
        auto point=[&](float s,float r){
            float angle=mix(a,b,s);
            return V{side*sinf(angle),cosf(angle),0}*r;
        };
        g.patch(44,9,[&](float u,float v){
            float t=(v-.5f)*pi;
            return Vertex(point(u,345+19*cosf(t))+Z*31*sinf(t),frame);
        },false,-side);
        for(float d:{-1.f,1.f}){
            g.tube(42,5,[&](float t){return four(point(t,346)+Z*(30*d),3.39f);},rim,Z);
            link(Z*48*d,point(.133f,351)+Z*24*d,3.5f,steel,7);
        }
        g.tube(39,6,[&](float t){return four(point(t,364),2.42f);},white,Z);
        if(hub.x<0){
            g.oval({-336,171,0},{24,38,27},steel,15,9);
            g.oval({-355,181,0},{14,31,23},reverse,17,9);
        }
    }
    void diamond(){
        V elbow=crank+V{122,38,0};
        link(crank,seat,17,frame,14);
        link(fork-X*51+Y*125,fork+V{47,-131,0},23,frame,17);
        const vector<Q> downTube={four(crank,21),four(elbow,21),Q{167,474,0,23},four(fork+V{27,-85,0},22)};
        g.curve(downTube,frame,38,14,Z);
        for(float d:{-1.f,1.f}){
            V h=rear+Z*57*d;
            link(h,crank+Z*31*d,11,frame);
            link(h,seat+V{40,-119,21*d},9.5f,frame);
            link(h,fork+Z*13*d,9,frame);
            g.curve({four(fork+V{53,-127,6*d},17),Q{503,489,52*d,14},
                     Q{537,369,53*d,9},four(front+Z*54*d,8)},frame,17,11);
            for(V o:{front,rear})g.oval(o+Z*56*d,{25,26,6},steel,11,7);
            link(shaft()+Z*14*d,fork+Z*17*d,3.35f,brass);
        }
        for(float t:{.561f,.593f,.625f}){
            V a=spline(downTube,t).xyz,b=spline(downTube,t+.019f).xyz;
            link(a,b,24.1f,white,14);
        }
        link(seat,seat+V{-23,68,0},13,rim);
        link(seat-Y*19,seat-Y*7,23,steel);
        // Prop stand and rubber ferrule support the lean.
        V pivot=crank+V{-138,19,-28};
        V tip=pivot+V{-104,-282,263};
        link(pivot,tip,9,steel);
        link(tip+Y*19,tip-Y*11,13,rubber);
    }
    static V shaft(){return mix(rear,fork,.377f);}
    void transmission(){
        // The common outer tangents determine the two chain runs.
        constexpr float a=103,b=38;
        V step=unit(crank-rear);
        float k=(a-b)/len(crank-rear);
        V up={-step.y,step.x,0};
        for(float side:{-1.f,1.f}){
            V n=up*(side*root(1-k*k))-step*k;
            V start=rear+n*b-Z*71,end=crank+n*a-Z*71;
            link(start,end,5.24f,dark,8);
            for(int i=0;i<35;i++){
                V p=mix(start,end,(i+.5f)/35);
                link(p-Z*6,p+Z*6,2.7f,oxide,5);
            }
        }
        {
            Scope freewheel(g,Frame{rear-Z*70}.turn(X,-.5f*pi));
            cylinder(-Y*9,b,17,oxide,26);
            band({},b,6,dark,29,7);
        }
        {
            Scope bracket(g,Frame{crank}.turn(X,-.5f*pi));
            cylinder(-Y*44,32,89,steel,24);
            band(Y*71,a-6,12,rim,44,8);
            band(Y*71,a+3,6,dark,44,7);
            for(int i=0;i<6;i++){
                Scope spoke(g,Frame{}.turn(Y,tau*i/6));
                link({0,71,14},{0,71,97},7.7f,rim,8);
                cylinder({0,77,76},6,7,steel,6);
            }
        }
        for(float d:{-1.f,1.f}){
            V from=crank+Z*96*d;
            V to=from+V{86,-149,9}*d;
            link(from,to,13.7f,rim,10);
            link(crank,from+Z*9*d,17,rim);
            box(to+Z*66*d,{74,22,114},8,dark,2);
            box(to+Z*66*d-Y*8,{59,15,96},4,brass);
            for(int i=-2;i<=2;i++)box(to+Z*(66*d+i*17)+Y*12,{71,7,9},3,rubber);
        }
    }
    void fittings(){
        // Swept handlebars, brake levers and sprung leather saddle.
        g.curve({four(fork+V{-35,101,0},13),Q{314,980,0,14},Q{337,1035,0,17},
                 Q{429,1044,0,19}},rim,23,11,Z);
        for(float d:{-1.f,1.f}){
            g.curve({Q{438,1045,0,13},Q{419,1042,131*d,12},Q{392,1056,239*d,12},
                Q{327,1087,286*d,12},Q{187,1101,334*d,11}},rim,22,10);
            V a={187,1101,334*d},b={314,1088,288*d};
            link(a,b,18,leather,14);
            for(int j=0;j<17;j++){
                float x=j/17.f;
                link(mix(a,b,x),mix(a,b,x+.022f),18.63f,leather.tint(.773f),12);
            }
            for(V tip:{a,b})link(tip-X*4,tip+X*4,19,brass);
            g.curve({four(b,7),Q{313,1041,271*d,9},Q{257,1036,284*d,8},
                    Q{221,1029,301*d,5}},steel,12,7);
            g.curve({Q{304,1074,294*d,3},Q{433,1042,231*d,3},Q{441,930,218*d,3},
                     Q{391,803,192*d,3},Q{443,686,43*d,3}},dark,28,6,X);
            link(seat+V{-26,53,0},seat+V{-93,41,47*d},6,steel);
            link(seat+V{-26,62,0},seat+V{89,69,22*d},6,steel);
            g.tube(52,6,[&](float f){
                float a=f*tau*4;
                return Q{-376+19*sinf(a),819+58*f,d*61+19*cosf(a),3.4f};
            },steel);
            link(rear+Z*62*d,{-739,727,d*79},6,rim,7);
            link(rear+Z*62*d,{-403,727,d*79},6,rim,7);
            g.curve({Q{-797,729,0,8},Q{-779,732,d*77,8},Q{-518,729,d*81,8},
                     Q{-369,727,d*72,7},Q{-273,739,0,7}},rim,19,8);
        }
        for(int j=0;j<4;j++)link({-736.f+114*j,729,-79},{-736.f+114*j,729,79},5,rim);
        g.patch(30,23,[&](float u,float v){
            float x=mix(-430.f,-143.f,v),angle=u*tau;
            float w=profile((const P[]){{0,1},{.077f,84},{.216f,103},{.731f,37},{.904f,32},{1,1}},v);
            float r=std::min(1.f,std::min(v,1-v)*16);
            V p={x,887-28*sinf(v*pi)+31*r*cosf(angle),w*sinf(angle)};
            return Vertex(p,leather.tint(.932f+.101f*cosf(angle)));
        },true);
        for(int i=0;i<6;i++)g.oval({-418,884,21.f*i-51},{5,6,6},brass,6,4);
        link({369,1057,-245},{369,1097,-245},7,steel);
        g.oval({369,1103,-245},{37,24,37},brass,22,9);
        cylinder({369,1124,-245},6,6,steel);
        g.rod({724,761,0},{799,803,0},11,rim);
        g.oval({789,796,0},{48,53,53},frame,25,15);
        Scope torch(g,Frame{{816,797,0}}.turn(Z,-pi*.5f));
        cylinder({},46,17,rim,24,4);
        g.oval({0,17,0},{42,17,42},opal,22,11);
    }
    void hamper(){
        for(float d:{-1.f,1.f}){
            link(front+Z*65*d,{644,754,128*d},6,steel);
            link({457,817,0},{662,747,d*97},9,steel);
        }
        Scope wicker(g,Frame{{638,729,0}});
        // The rods pass over and under alternating canes.
        auto rimAt=[](float a,float h,float offset){
            return V{sinf(a)*(127+42*h+offset),h*241,cosf(a)*(175+46*h+offset)};
        };
        constexpr int ribs=32;
        for(int i=0;i<ribs;i++){
            float a=tau*i/ribs;
            g.tube(4,6,[&](float t){return four(rimAt(a,t,0),5.86f);},cane,X);
        }
        for(int j=0;j<=17;j++){
            g.tube(ribs*4,5,[&](float f){
                float a=f*tau;
                float offset=j==0||j==17?0:7.22f*cosf(ribs*.5f*a+j*pi);
                return four(rimAt(a,j/17.f,offset),j==0||j==17?10.f:7.6f);
            },j%3?flax.tint(.963f):cane.tint(1.124f),Y);
        }
        g.oval({},{129,11,177},cane,22,8);
        // Two loaves and a little bunch of flowers, carried face out.
        {
            Scope packet(g,Frame{{44,113,111}}.turn(Z,-.283f).turn(X,.212f));
            spin({},{{0,0},{68,0},{85,174},{76,180},{71,134},{0,129}},maple,11);
            for(int j=0;j<2;j++){
                float h=352.f+59*j;
                Scope bread(g,Frame{{0,123,j*74.f-37}}.turn(Z,-.107f*j));
                Scope face(g,Frame{}.turn(Y,pi+.37f*j));
                Oven(g).baton(h,36,Paint(0xc77637,BREAD,.767f),j+7.65f);
            }
        }
        Dice d{85261};
        Planter plants(g);
        for(int i=0;i<10;i++){
            V stem={d.sym()*47,111,-73};
            float a=tau*i/10;
            V tip={127*sinf(a),d.range(286,401),117*cosf(a)-97};
            link(stem,tip,2,plants.stem,6);
            V p=mix(stem,tip,.46f);
            plants.leaf(p,p+unit(tip-stem+V{58,0,57})*152,Y,d.range(21,36),.318f,plants.stem,false);
            plants.bloom(tip,d.range(17,27),i%2?white:i%3?Paint(0xef7662,MATTE):ochre,d);
        }
    }
    static Frame place(){
        return Frame{{-2338,flagstone,-3367}}.turn(Y,-.122f).turn(X,.054f);
    }
    static std::array<Q,3> contacts(){
        Frame at=place();
        return {four(at.at(front-Y*337),.122f),four(at.at(rear-Y*337),.122f),
                four(at.at(crank+V{-242,-274,235}),0)};
    }
    void build(){
        Scope cycle(g,place());
        wheel(front);wheel(rear);
        mudguard(rear,-1.78f,1.354f);
        mudguard(front,-1.38f,.638f);
        diamond();transmission();
        fittings();hamper();
    }
};
} // namespace jf::curtain
