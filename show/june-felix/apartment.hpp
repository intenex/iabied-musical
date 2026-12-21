#pragma once
#include "interior.hpp"
#include "swifts.hpp"

namespace jf {
struct Apartment : Interior {
    using Interior::Interior;
    // Half width and height from the underside. The hand and sleeve
    // check uses this same bullnose profile, including the bevel below.
    inline static const std::array<Pair,15> block={{
        {0,0},{456,0},{514,0},{535,.6f},{543,3},{548,7},{550,14},{550,27},
        {549,32},{546,35},{542,37},{536,38},{510,38},{434,38},{0,38}
    }};
    void table(){
        // A maple butcher block with bullnose edge and splayed legs.
        const auto& contour=block;
        g.patch(52,int(contour.size())-1,[&](float u,float v){
            int k=roundf(v*(contour.size()-1));
            int i=int(roundf(u*52))%52;
            float angle=(i/13+(i%13)/12.f)*pi*.5f;
            float sx=i<26?1:-1,sz=(i<13||i>=39)?1:-1;
            auto p=contour[k];
            float d=p.x,e=390*d/550,r=61*d/550;
            V o={sx*(d-r)+r*sinf(angle),592+p.y,sz*(e-r)+r*cosf(angle)};
            V uv={o.z,o.x,o.y};
            V normal=k<=2?-Y:k>=11?Y:V{};
            return Vertex(o,Paint(0xe5b187,WOOD,.355),four(uv,1),normal);
        },true);
        for(float s:{-1.f,1.f}){
            box({0,557,324*s},{970,76,28},3.2,honey);
            box({470*s,557,0},{32,76,662},3,honey);
            box({0,571,341*s},{953,4,4},1.2,maple);
            for(float t:{-1.f,1.f}){
                Scope leg(g,Frame{{485*s,593,330*t}}.turn(Z,.035f*s).turn(X,-.036f*t));
                box({0,-299,0},{57,598,57},6.3,honey,2);
                box({0,-88,0},{59,11,59},4,honey.tint(.88f));
                stud({0,-37,28},6,2,oak);
            }
        }
    }
    void chair(V placement,bool yellow){
        Frame f=Frame{{placement.x,0,placement.y}}.turn(Y,placement.z);
        Scope local(g,f);
        Paint wood=yellow?Paint(0xb57948,WOOD,.452):Paint(0x955b3e,WOOD,.46);
        // A scooped seat with a rolled front edge. The perimeter
        // rises under the side rails, leaving the load surface at 398.
        vector<Pair> seats={{0,360},{178,360},{197,360},{208,362},{212,366},
                            {215,374},{215.5f,383},{214,391},{211,396},{205,399},
                            {192,401},{160,401},{130,399},{95,398.28f},{60,398},{0,398}};
        g.patch(68,int(seats.size())-1,[&](float u,float t){
            int j=int(roundf(t*(seats.size()-1)));
            auto [d,h]=seats[j];
            int k=int(roundf(u*68))%68;
            float theta=(k/17+(k%17)/16.f)*pi*.5f;
            float radius=39*d/215.5f;
            float x=(k<34?1:-1)*(d-radius)+radius*sinf(theta);
            float z=(k<17||k>=51?1:-1)*(d*.958f-radius)+radius*cosf(theta);
            V pos={x,h-ss(8,11,j)*ss(145,205,z)*2.74f,z};
            V norm=j<2?-Y:j>=13?Y:V{};
            return Vertex(pos,wood.tint(.98f+.044f*ss(375,401,h)),four(V{x,z,h}),norm);
        },true);
        for(float s:{-1.f,1.f}){
            for(float t:{-1.f,1.f}){
                V a={s*166,372,t*153},b={s*199,1.5f,t*188};
                g.tube(37,16,[&](float u){
                    float shoulder=2.03f*bell((u-.098f)/.043f)+1.9f*bell((u-.466f)/.063f);
                    return four(mix(a,b,u),21-8*u+shoulder+.83f*sinf(u*6.4f));
                },wood);
                // A shadow line, a turned collar and a discreet felt pad.
                Frame rail=Frame::look(a,b-a,X).turn(X,pi*.5f);
                Scope leg(g,rail);
                band({0,32,0},22.16f,1.31f,wood.tint(.84f),18,6);
                band({0,46,0},21.1f,1.06f,wood.tint(.946f),18,6);
                band({0,359,0},13.1f,.66f,wood.tint(.73f),18,6);
                cylinder({0,len(b-a)-2,0},12.9f,4.6f,ink,16);
            }
            // Aprons, stretcher rails and exposed dowel caps.
            box({s*164,344,0},{21,37,305},3.7f,wood.tint(.889f),2);
            box({0,344,s*156},{323,38,22},3.2f,wood.tint(.922f),2);
            box({0,332,s*167},{300,4,3},1.46f,wood.tint(.743f));
            g.rod({183*s,171,-172},{183*s,171,172},12,wood);
            g.rod({-182,207,168*s},{182,207,168*s},10,wood);
            for(float q:{-1.f,1.f}){
                V center={s*181.21f,207,q*168};
                Scope pin(g,Frame{center}.turn(Y,s*pi*.5f));
                stud({0,0,15.8f},7.12f,1.23f,wood.tint(.716f));
                stud({0,0,16.7f},5.88f,1.17f,wood.tint(1.075f));
            }
            g.curve({Q{188*s,359,-157,20},Q{188*s,571,-191,19},Q{188*s,800,-206,19}},wood,12,14);
        }
        for(int j=-2;j<=2;j++){
            float x=j*57;
            g.curve({Q{x,392,-158,14},Q{x,572,-213,14},Q{x,740,-228,13}},wood,12,12,X,.59f);
        }
        g.patch(24,24,[&](float u,float v){
            float x=u*2-1;
            float angle=v*tau;
            float a=copysignf(powf(fabsf(sinf(angle)),.39f),sinf(angle));
            float b=copysignf(powf(fabsf(cosf(angle)),.39f),cosf(angle));
            V p={215*x,762+60*a-10*x*x,-237+33*x*x+18*b};
            return Vertex(p,wood,four(p));
        });
        for(float s:{-1.f,1.f}){
            box({214*s,751,-204},{10,120,33},5,wood,2);
            stud({188*s,749,-196},7,4,wood.tint(.67f));
        }
    }
    void pendant(){
        Scope s(g,Frame{{0,1820,0}});
        cylinder({0,160,0},6,620,carbon);
        cylinder({0,737,0},69,41,iron);
        cylinder({0,186,0},52,87,brass,32,8);
        spin({},{{270,4},{269,17},{264,37},{244,83},{208,128},{163,163},
                 {100,192},{58,201},{46,209},{0,210}},Paint(0x9e7043,BRASS,.37),72);
        spin({},{{0,205},{58,198},{100,189},{160,159},{203,125},{240,83},{260,37},{266,17},{266,4}},Paint(0xffc576,LAMP,1.86),72);
        band({0,6,0},269,4,brass,76,9);
        cylinder({0,81,0},37,108,white);
        g.oval({0,31,0},{74,86,74},Paint(0xffdfab,LAMP,6.6f),44,22);
    }
    void fixed(){
        table();
        size_t start=g.v.size();
        pendant();
        environment();
        scenery(start);
    }
    void scenery(size_t start){
        for(size_t i=start;i<g.v.size();i++)g.v[i].p.w+=32;
    }
    void action(const Action& a,bool casementInPlace=true){
        chair(a.chair[0],false);chair(a.chair[1],true);
        size_t start=g.v.size();
        openings(a,casementInPlace);
        Swift{g}.flock(a);
        scenery(start);
    }
};
} // namespace jf
