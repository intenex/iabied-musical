#pragma once
#include "performance.hpp"

// A performance read off real footage, phrase by phrase: acting/NN.motion, written by
// tools/capture/perform.py. It carries what no curve sheet can: brows, cheeks, head and shoulders
// that move together, hold, and move again. The lips' speech, the eyes' target, the hands' work and
// the blocking stay with the take. Delete a scene's .motion file and the cue sheet's own beats return.
namespace jf::captured {
struct Moment {
    float trust,pitch,yaw,roll,lean,sway,lift,thrust;            // degrees; the last two in mm
    float inner,outer,arch,knit,wide,droop,squint,smile,wry,frown,cheek,blink;
};
constexpr int FIELDS=sizeof(Moment)/sizeof(float);
struct Track {
    int count=0;
    vector<Moment> of[2];                                        // June, Felix
    vector<Moment> slow[2];                                      // the same without its quick part
    bool has(int role)const{return role<2&&count>0;}
    const Moment& at(int role,int i)const{return of[role][std::clamp(i,0,count-1)];}
    const Moment& mood(int role,int i)const{return slow[role][std::clamp(i,0,count-1)];}
};
inline float* row(Moment& m){return reinterpret_cast<float*>(&m);}
inline const float* row(const Moment& m){return reinterpret_cast<const float*>(&m);}
inline Track read(const string& id){
    Track out;
    if(getenv("JF_NO_CAPTURE"))return out;
    std::ifstream in("show/june-felix/acting/"+id+".motion",std::ios::binary);
    if(!in)return out;
    int32_t head[4];
    in.read(reinterpret_cast<char*>(head),sizeof(head));
    if(!in||head[0]!=20261223||head[1]<1||head[1]>50000||head[2]!=2||head[3]!=FIELDS)
        throw std::runtime_error("Bad captured performance for "+id+". Run tools/capture/perform.py.");
    vector<int16_t> data(size_t(head[1])*2*FIELDS);
    in.read(reinterpret_cast<char*>(data.data()),data.size()*2);
    if(!in)throw std::runtime_error("Short captured performance for "+id);
    out.count=head[1];
    for(int r=0;r<2;r++){
        out.of[r].resize(out.count);
        for(int i=0;i<out.count;i++)for(int k=0;k<FIELDS;k++)
            row(out.of[r][i])[k]=data[(size_t(i)*2+r)*FIELDS+k]/500.f;
        // what the moment feels like, against what flickers across it: about a second and a half
        constexpr int R=48;
        out.slow[r].resize(out.count);
        for(int i=0;i<out.count;i++){
            float mass=0;Moment sum{};
            for(int k=-R;k<=R;k+=2){
                float w=bell(k/24.f);const Moment& m=out.at(r,i+k);
                for(int c=0;c<FIELDS;c++)row(sum)[c]+=w*row(m)[c];
                mass+=w;
            }
            for(int c=0;c<FIELDS;c++)row(out.slow[r][i])[c]=row(sum)[c]/mass;
        }
    }
    return out;
}
} // namespace jf::captured
