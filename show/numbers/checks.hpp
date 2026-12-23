#pragma once
// Checks that need no picture: what a viewer would see as a mistake, found in the numbers a frame is built from.
//   stage SHOW lights   the light on the stage steps between two frames that aren't a cut
//   stage SHOW pops     something in the picture appears, vanishes or jumps between two frames that aren't a cut
#include "stage.hpp"
#include <cstdio>

namespace jf::numbers {
inline void lightSteps(Show& show){
    for(float aspect:{16/9.f,9/16.f}){
        show.aspect=aspect;
        vector<V> at;for(float x:{-1800.f,-1000.f,-400.f,0.f,400.f,1000.f,1800.f})for(float y:{150.f,900.f,1700.f})for(float z:{-2200.f,-500.f,300.f})at.push_back(V{x,y,z});
        vector<float> was;vector<vector<float>> change;const int n=int(show.duration()*30);
        for(int f=0;f<n;f++){
            Light l=show.light(f/30.f,show.lens(f/30.f));vector<float> now;
            for(V p:at){
                float sum=(l.skyRGB.x+l.skyRGB.y+l.skyRGB.z)*2;
                for(int k=0;k<9;k++){
                    const Q* q=&l.lamps[4*k];V from{q[0].x,q[0].y,q[0].z},axis{q[1].x,q[1].y,q[1].z},d=p-from;float away=len(d),in=dot(d*(1/std::max(away,1.f)),axis);
                    float cone=q[0].w<=q[1].w?float(in>q[1].w):smooth(sat((in-q[1].w)/(q[0].w-q[1].w)));if(!k)cone=mix(q[3].y,1.f,cone);
                    float reach=k?q[2].w:0;sum+=(q[2].x+q[2].y+q[2].z)*cone*(reach>0?1/(1+away*away/(reach*reach)):1);
                }
                now.push_back(sum);
            }
            if(f)for(size_t i=0;i<now.size();i++)was[i]=fabsf(now[i]-was[i])/(.6f+std::min(now[i],was[i]));
            if(f)change.push_back(was);
            was=now;
        }
        for(int f=2;f+2<int(change.size());f++){
            if(show.shot((f-1)/30.f)!=show.shot((f+3)/30.f))continue; // change[f]: from frame f to f+1
            float worst=0;for(size_t i=0;i<at.size();i++){float c=change[f][i],round=std::max({change[f-2][i],change[f-1][i],change[f+1][i],change[f+2][i]});if(c>2.5f*(round+.01f))worst=std::max(worst,c);}
            if(worst>.06f)printf("%s %5d %8.3f s: the light changes by %.0f%% in one frame\n",aspect>1?"16:9":"9:16",f+1,(f+1)/30.f,worst*100);
        }
    }
}
// Where a set of points falls in the picture: the share of the picture's width and height it spans, and its middle.
struct Seen {float w=0,h=0,x=0,y=0;};
inline Seen seen(const Lens& l,float aspect,const vector<V>& pts){
    V back=unit(l.eye-l.target),right=unit(cross(Y,back)),up=cross(back,right);const float dist=len(l.eye-l.target);
    float x0=1e9f,x1=-1e9f,y0=1e9f,y1=-1e9f;
    for(V p:pts){
        V d=p-l.eye;float z=-dot(d,back);if(z<50)continue;
        float half=l.width*.5f*z/dist,x=dot(d,right)/half,y=dot(d,up)/half*aspect;
        if(fabsf(x)>1||fabsf(y)>1)continue;
        x0=std::min(x0,x);x1=std::max(x1,x);y0=std::min(y0,y);y1=std::max(y1,y);
    }
    return x1<x0?Seen{}:Seen{(x1-x0)*.5f,(y1-y0)*.5f,(x0+x1)*.25f+.5f,.5f-(y0+y1)*.25f};
}
inline void pops(Show& show,int from,int count){
    Reel reel(show,1);const int cast=show.cast(),end=std::min(int(show.duration()*30),from+count);
    struct Was {vector<vector<V>> p;Lens lens;int shot=-1;};
    Was w[4];                                       // the last four frames
    auto keep=[&](int i){Was o;auto& f=reel.frame(i);o.lens=f.lens;o.shot=f.shot;o.p.resize(cast);size_t at=0;for(int k=0;k<cast;k++){for(size_t j=0;j<f.lengths[k];j++)o.p[k].push_back(V(f.mesh.v[at+j].p.xyz));at+=f.lengths[k];}return o;};
    const float JUMP=300;
    for(int i=from;i<end;i++){
        w[0]=std::move(w[1]);w[1]=std::move(w[2]);w[2]=std::move(w[3]);w[3]=keep(i);
        if(i<from+3||w[1].shot!=w[2].shot)continue;   // between w[1] and w[2]: frames i-2 and i-1
        for(int k=0;k<cast;k++){
            const auto &a=w[1].p[k],&b=w[2].p[k];vector<V> gone,come;
            if(a.size()==b.size()){
                const bool before=w[0].shot==w[1].shot&&w[0].p[k].size()==a.size(),after=w[3].shot==w[2].shot&&w[3].p[k].size()==b.size();
                for(size_t j=0;j<a.size();j+=3){
                    float d=len(b[j]-a[j]);if(d<JUMP)continue;
                    float round=std::max(before?len(a[j]-w[0].p[k][j]):0.f,after?len(w[3].p[k][j]-b[j]):0.f);
                    if(d>3*(round+40)){gone.push_back(a[j]);come.push_back(b[j]);}
                }
            }else{ // something was added or left out: what remains when the matching start and end are taken away
                size_t n=std::min(a.size(),b.size()),head=0,tail=0;
                while(head<n&&len(a[head]-b[head])<JUMP)head++;
                while(tail<n-head&&len(a[a.size()-1-tail]-b[b.size()-1-tail])<JUMP)tail++;
                gone.assign(a.begin()+head,a.end()-tail);come.assign(b.begin()+head,b.end()-tail);
            }
            Seen g=seen(w[1].lens,show.aspect,gone),c=seen(w[2].lens,show.aspect,come);
            auto tell=[&](const char* what,Seen s){if(s.w>.012f&&s.h>.012f)printf("%s %5d %8.3f s  part %2d  %-8s %3.0f%% x %2.0f%% of the picture, around %.0f%%, %.0f%%\n",show.aspect>1?"16:9":"9:16",i-1,(i-1)/30.f,k,what,s.w*100,s.h*100,s.x*100,s.y*100);};
            tell("goes",g);tell("comes",c);
        }
    }
}
} // namespace jf::numbers
