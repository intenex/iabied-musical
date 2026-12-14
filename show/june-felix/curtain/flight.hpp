#pragma once
#include "../swifts.hpp"

namespace jf::curtain {
// A continuation of the three swifts from The Plan. The paths are in
// world space. The lift vector needed to turn at speed determines bank.
struct Flight {
    static constexpr int birds=Swift::count,beats=32;
    static_assert(birds==3);
    struct Arc {
        V p,v,a;
        void steer(float t,float center,float width,V change){
            float u=t-center;
            float radius=sqrtf(sq(u)+sq(width));
            float origin=sqrtf(sq(center)+sq(width));
            p+=.5f*(t+radius-origin)*change;
            v+=.5f*(1+u/radius)*change;
            a+=.5f*sq(width/radius)/radius*change;
        }
    };
    static float flyby(float t){return bump(67.481f,68.23f,69.619f,70.836f,t);}
    static float clock(int i,float t){
        constexpr float delay[]={0,.26f,.445f};
        return t-68.18f-delay[i];
    }
    static Arc path(int i,float t){
        float s=clock(i,t);
        constexpr V offset[]={{-.3f,-.559f,0},{.98f,.363f,0},{1.487f,-.283f,0}};
        V v={-3.382f,-7.17f,-10.126f+.17f*i};
        Arc arc={V{-8.18f,14.588f,-17.796f}+offset[i]+v*s,v,{}};
        // Dive from above the apartment, pull out over the street
        // and arc through the sun before turning up the estuary.
        arc.steer(s,-.411f,.752f,11.853f*Y);
        arc.steer(s,2.382f,.922f,4.485f*X);
        arc.steer(s,2.931f,.961f,-2.793f*Y);
        arc.steer(s,7.154f,1.561f,-5.316f*X);
        arc.steer(s,8.49f,1.573f,.791f*Y);
        arc.steer(s,12.4f,1.368f,-9*X);
        arc.steer(s,12.57f,.748f,4.1f*Z);
        // Differentiate the three sightlines on the return to open air.
        constexpr V x[]={{.09f,0,0},{2.37f,-3.38f,.858f},{1.763f,-4.192f,2.334f}};
        constexpr V y[]={{0,0,0},{.119f,-.624f,.539f},{-1.873f,2.008f,-.484f}};
        arc.steer(s,1.094f,.69f,x[i].x*X);
        arc.steer(s,3.641f,.73f,x[i].y*X);
        arc.steer(s,6.41f,1.831f,x[i].z*X);
        arc.steer(s,.591f,.469f,y[i].x*Y);
        arc.steer(s,2.586f,.858f,y[i].y*Y);
        arc.steer(s,7.51f,1.074f,y[i].z*Y);
        return arc;
    }
    static float beat(int i,float t){
        float s=clock(i,t);
        float angle=(5.24f+i*.331f)*s+.31f*i+.12f*sinf(2.641f*s-.73f*i);
        return angle-floorf(angle);
    }
    static float glide(int i,float t){
        float s=clock(i,t);
        float phase=s-.061f*i;
        float late=.5f+.5f*sinf(s*2.13f-1.4f*i);
        return sat(bump(-2,-.73f,.083f,.409f,phase)+
                   bump(.878f,1.126f,1.821f,2.117f,phase)+
                   bump(2.793f,3.09f,4.62f,4.91f,phase)+
                   ss(5.071f,5.69f,phase)*ss(.271f,.769f,late));
    }
    static Frame frame(int i,float t){
        Arc a=path(i,t);
        float s=clock(i,t);
        float active=1-glide(i,t);
        float theta=beat(i,t)*tau;
        V force=9.81f*Y+a.a;
        Frame f=Frame::look(a.p*1000,a.v,force);
        f.o+=f.y*(-6.87f*active*cosf(theta-.35f));
        float trim=.103f*sinf(3.37f*s+1.243f*i)+.044f*cosf(5.81f*s+.7f*i);
        return f.turn(Z,trim).turn(X,.047f*active*sinf(theta)-.043f);
    }
    // Sample the actual 3D wing rig on a closed cycle with a separate
    // spread-wing glide. Positions and shading normals share weights.
    struct Feather {Q p,n;};
    static vector<Feather> shapes(int& stride){
        vector<Feather> data;
        Mesh bird;
        for(int j=0;j<=beats;++j){
            bird.reset();
            Swift{bird}.build(float(j)/beats,j==beats);
            if(j==0){stride=int(bird.v.size());data.reserve(stride*(beats+1));}
            if(int(bird.v.size())!=stride)throw std::runtime_error("Swift topology changed across wingbeats");
            for(auto& v:bird.v)data.push_back({v.p,v.n});
        }
        return data;
    }
    static std::array<Q,birds> keys(float t,int stride){
        std::array<Q,birds> result;
        for(int i=0;i<birds;++i){
            float phase=beat(i,t)*beats;
            int j=int(phase);
            result[i]={float(stride*j),float(stride*((j+1)%beats)),phase-j,glide(i,t)};
        }
        return result;
    }
    static void append(Mesh& g,int i){
        auto start=g.v.size();
        Swift{g}.build(0,true);
        for(size_t j=start;j<g.v.size();++j){
            auto& v=g.v[j];
            v.c.w=-41;
            v.uv={float(j-start),float(i),ss(11,133,fabsf(v.p.x)),0};
        }
    }
};
} // namespace jf::curtain
