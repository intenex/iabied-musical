#pragma once
#include "wardrobe.hpp"

namespace jf {
constexpr const char* castName[]={"june","felix","okafor","ada"};
inline Role castRole(const string& name){
    for(int i=0;i<4;i++)if(castName[i]==name)return Role(i);
    throw std::runtime_error("Unknown actor "+name);
}
inline Pose fitting(Role id,bool relaxed=false){
    string path=string("out/june-felix/studio/")+castName[id]+(relaxed?"-stand":"-bind")+".rig";
    std::ifstream file(path,std::ios::binary);
    float raw[JOINTS*12+40*4];
    if(!file.read(reinterpret_cast<char*>(raw),sizeof(raw))||file.peek()!=EOF)
        throw std::runtime_error("Run fitting.mts to generate "+path);
    Row in{raw,raw+std::size(raw)};
    Pose p;
    p.visible=true;
    for(auto& f:p.bone)f=in.basis();
    for(auto& hand:p.finger)for(auto& digit:hand)for(auto& q:digit)
        q={in.get(),in.get(),in.get(),in.get()};
    p.convergence=.44;
    if(relaxed){
        p.e.smile=id==FELIX?.24f:.11f;
        p.e.cheek=.119f;
        p.e.arch=id==FELIX?.172f:-.103f;
        p.e.inner=.09f;
        p.e.gazeY=.004f;
        p.e.jaw=.062f;
    }
    return p;
}
} // namespace jf
