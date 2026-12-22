#pragma once
// Leather shoes for the stage, built in the ankle's frame like Footwear. The floor is 78.1 below the ankle.
#include "../june-felix/footwear.hpp"

namespace jf::figure {
struct Leather {
    Mesh& g;Role who;int sign; // sign: 1 left, -1 right
    static V welt(float a,float slim,float toe,int sign){ // the outline of the sole
        float c=cosf(a),s=sinf(a),z=39+(c>0?111:104)*c*(1+.05f*sq(s));
        float x=s*(39+9*bell((z-102)/50)+6*bell((z+32)/36)+6*sq(c))*slim*(1-toe*ss(104,150,z));
        return {x-sign*(3.4f*ss(37,135,z)+4.5f*ss(2,-20,-sign*x)*bell((z-16)/46)),-78.1f+7*ss(98,150,z),z};
    }
    // A plain laced town shoe with a toe cap.
    void oxford(Paint hide){
        Scope size(g,Frame{{},X*(ankleHeight(who)/78.1f),Y*(ankleHeight(who)/78.1f),Z*(ankleHeight(who)/78.1f)});
        Paint sole(hide.c*.55f+V{.012f,.009f,.007f},MATTE,.5f),dark=hide.tint(.55f),lace(hide.c*.9f+vec(.012f),JERSEY,.7f);
        auto ring=[&](float a){return welt(a,1,.13f,sign);};
        auto edge=[&](float u,float t){ // a heel, a waist that clears the floor, a thin sole
            float a=u*tau;V p=ring(a);float arch=11*ss(-14,4,p.z)*ss(84,46,p.z);
            return p+unit(V{sinf(a),0,cosf(a)})*(1.6f*ss(.55f,.8f,t)-1.2f)+Y*(mix(arch,14.5f,t));
        };
        g.patch(72,9,[&](float u,float t){return Vertex(edge(u,t),sole,Q{u*530,t*16,0,0});},true);
        g.patch(72,4,[&](float u,float t){return Vertex(mix(V{0,-77.6f,40},edge(u,0),t),sole.tint(.7f));},true);
        g.patch(72,3,[&](float u,float t){V a=edge(u,1),b=ring(u*tau)*V{.86f,1,.93f}+Y*15.f;return Vertex(mix(a,b,t),sole.tint(1.3f));},true);
        auto upper=[&](float a,float t){
            V p=ring(a);float toe=ss(30,142,p.z),heel=ss(32,-39,p.z);
            V hole{36*sinf(a),-5+4*sq(cosf(a)),42*cosf(a)-10};
            V at=mix(p*V{.965f,1,.98f}+Y*13,hole,ss(.02f,1,t));
            float bulge=11*sinf(pi*t);
            at+=V{sinf(a)*bulge*(.62f-.24f*heel),bulge*(.9f-.83f*toe),cosf(a)*bulge*(.62f-.44f*heel)};
            float top=profile((const P[]){{0,-59.f},{.10f,-43.f},{.23f,-35.5f},{.41f,-31.5f},{.59f,-24.5f},{.77f,-15.f},{1,-1}},t);
            at.y=mix(at.y,top,toe*(1-ss(.80f,.98f,t)));
            at.z+=toe*3.4f*bell((t-.16f)/.12f)*ss(0,.12f,t);
            return at;
        };
        g.patch(72,34,[&](float u,float t){return Vertex(upper(u*tau,t),hide.tint(1-.3f*ss(.95f,1,t)),Q{u*537,t*150,0,0});},true);
        auto line=[&](auto f,int n,float r,Paint q){g.tube(n,6,[&](float t){return four(f(t),r);},q);};
        line([&](float s){return upper(tau*s,.955f);},58,2.4f,hide);
        for(float d:{0.f,.016f})line([&](float s){float b=(s-.5f)*2.35f;return upper(b,.262f+d-.075f*sq(b))+Y*.2f;},40,.75f,dark); // the cap
        line([&](float s){float b=(s-.5f)*2.7f;return upper(b,.43f+.13f*sq(b))+Y*.2f;},40,.75f,dark);
        for(int s:{-1,1}){
            line([&](float t){return upper(s*(2.5f-.35f*t),.10f+.80f*t);},24,.7f,dark);
            line([&](float t){return upper(s*mix(.10f,.17f,t),mix(.455f,.93f,t))+Y*.6f;},20,1.4f,hide); // the facings meet
        }
        for(int j=0;j<5;j++){
            float t=.50f+.088f*j;V p=upper(-.30f,t),q=upper(.30f,t+.02f),m=upper(0,t+.01f)+V{0,3.f,1.6f};
            g.tube(12,6,[&](float f){return four(mix(p,q,f)+(m-mix(p,q,.5f))*(4*f*(1-f)),1.7f);},lace,Y,.7f);
        }
        V knot=upper(0,.90f)+V{0,4,4};g.oval(knot,{5.6f,4,4.6f},lace,12,8);
        for(int s:{-1,1})g.curve({four(knot,1.5f),four(knot+V{s*13.f,4,4},1.5f),four(knot+V{s*21.f,-1,1},1.5f),four(knot+V{s*13.f,-4,3},1.5f),four(knot,1.5f)},lace,18,6,Y,.7f);
    }
    // A low court shoe over a stockinged foot, with a flat bow.
    static float topline(float a){float c=cosf(a);return c>0?mix(-46.f,-29.f,ss(.70f,.98f,c)):mix(-46.f,-22.f,ss(-.5f,-.95f,c));}
    void court(Paint satin){
        float k=ankleHeight(who)/78.1f;Scope size(g,Frame{{},X*k,Y*k,Z*k});
        Paint sole(0x2b211e,MATTE,.5f);
        auto last=[&](float a,float t){
            float c=cosf(a),in=ss(.35f,1,t);V p=welt(a,.93f,.24f,sign);
            float y=mix(p.y+2,topline(a),t),shut=ss(.60f,.97f,c);
            p.z-=shut*in*48;p.x=p.x*(1-.09f*in)+sinf(a)*4*sinf(pi*t);p.z+=c*4*sinf(pi*t);
            return V{p.x,y+shut*in*3,p.z};
        };
        g.patch(80,16,[&](float u,float t){return Vertex(last(u*tau,t),satin,Q{u*560,t*50,2,0});},true);
        g.patch(80,12,[&](float u,float t){return Vertex(last(u*tau,1-.8f*t)*V{.96f,1,.97f},satin.tint(.55f),Q{u*560,t*50,2,0});},true); // the lining
        g.patch(80,4,[&](float u,float t){return Vertex(mix(V{0,-75.f,38},last(u*tau,0),t),sole);},true);
        // a small covered heel under the back
        g.patch(28,6,[&](float u,float t){float a=u*tau;return Vertex(V{(19-3*t)*sinf(a),mix(-66.f,-78.f,t),-34+(20-4*t)*cosf(a)},satin.tint(.9f),Q{u*100,t*12,2,0});},true,-1);
        g.tube(80,6,[&](float u){return four(last(u*tau,1),1.7f);},satin.tint(.8f));
        Scope bow(g,Frame{{0,-27,96}}.turn(X,.5f));
        for(int d:{-1,1})g.curve({Q{0,0,2,3},Q{d*12.f,5,5,8},Q{d*24.f,3,4,9},Q{d*25.f,-4,3,7},Q{d*11.f,-4,2,5},Q{0,0,2,3}},satin.tint(1.1f),22,9,Z,.34f);
        g.oval({0,0,5},{4.6f,5.4f,4},satin,14,9);
    }
};
} // namespace jf::figure
