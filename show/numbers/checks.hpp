#pragma once
// Checks that need no picture: what a viewer would see as a mistake, found in the numbers a frame is built from.
//   stage SHOW lights   the light on the stage steps between two frames that aren't a cut
//   stage SHOW pops     something in the picture appears, vanishes or jumps between two frames that aren't a cut
//   stage SHOW faces    somebody else's arm, or a prop, lies across a face that looks our way, or is pushed into a head
//   stage SHOW cropped  somebody stands at the side of the picture with the edge through the face, or with half of the body or more cut off
//   stage SHOW signs    words on a sign are partly outside the picture (whether somebody stands in front of the sign it doesn't know: look)
//   stage SHOW edges    the map of the key light's shadows ends inside the picture: past it nothing is in shadow, which can draw a straight line across a cloth
#include "stage.hpp"
#include "flats.hpp"
#include <cstdio>
#include <dispatch/dispatch.h>
#include <map>
#include <tuple>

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
// Every face that looks towards the lens, ten times a second: how much of it something hides, and whether anything is inside it.
// A performer's own hand counts only when it is well in front (a finger on the lips is a gesture, not a mistake).
inline void faces(Show& show,int from,int count){
    Reel reel(show,1);const int cast=show.cast(),end=std::min(int(show.duration()*30),from+count);
    constexpr int N=9;constexpr float WIDE=62,UP=34,DOWN=86,NEAR=70,OWN=150;   // the part of a face that has to be seen, and what counts as in front
    struct Run {int a=-1,b=-1;float most=0;};std::map<std::tuple<int,int,int,int>,Run> open; // shot, whose, by what, 0 hides 1 inside
    auto close=[&](int now){for(auto it=open.begin();it!=open.end();){if(now-it->second.b<=6){++it;continue;}
        auto [shot,who,by,kind]=it->first;const Run& r=it->second;
        printf("%s %8.2f to %7.2f s  part %2d's face  %s %s part %2d%s\n",show.aspect>1?"16:9":"9:16",r.a/30.f,r.b/30.f,who,kind?"has":"hidden",kind?"inside it":(std::to_string(int(r.most*100))+"% by").c_str(),by,by==who?" (its own)":"");it=open.erase(it);}fflush(stdout);};
    for(int i=from;i<end;i++){
        const bool cut=i>from&&show.shot(i/30.f)!=show.shot((i-1)/30.f);if((i-from)%3&&!cut)continue;
        auto& f=reel.frame(i);const Lens& l=f.lens;const V back=unit(l.eye-l.target);const float far_=len(l.eye-l.target);
        for(int k=0;k<cast;k++){
            struct Head {V sum{},n{};int c=0;};vector<Head> heads;
            for(auto& v:reel.parts[k].v)if(int(v.p.w)==EYE){V q=v.p.xyz;Head* h=nullptr;for(auto& o:heads)if(len(o.sum/float(o.c)-q)<130){h=&o;break;}if(!h){heads.push_back({});h=&heads.back();}h->sum+=q;h->n+=V(v.n.xyz);h->c++;}
            for(auto& e:reel.parts[k].eyes){Head* h=nullptr;for(auto& o:heads)if(len(o.sum/float(o.c)-e.at)<130){h=&o;break;}if(!h){heads.push_back({});h=&heads.back();}h->sum+=e.at;h->n+=e.out;h->c++;}
            for(auto& h:heads){
                const V at=h.sum/float(h.c),to=at-l.eye;const float dist=len(to),deep=-dot(to,back);if(deep<200||len(h.n)<.001f)continue;
                const V axis=to/dist,n=unit(h.n);if(dot(n,axis)>-.35f)continue;                       // looking away
                const float half=l.width*.5f*deep/far_;const V r0=unit(cross(Y,back)),u0=cross(back,r0);
                if(fabsf(dot(to,r0))>half*.97f||fabsf(dot(to,u0))>half/show.aspect*.97f||WIDE/half<.018f)continue; // out of the picture, or tiny
                const V right=unit(cross(axis,Y)),up=cross(right,axis);
                vector<std::pair<float,int>> found(cast);auto* told=found.data();                     // each part's share of the face, and its hits inside the head
                dispatch_apply(cast,dispatch_get_global_queue(QOS_CLASS_UTILITY,0),^(size_t part){
                    const int j=int(part);const Mesh& m=reel.parts[j];const float limit=dist-(j==k?OWN:NEAR);bool hit[N*N]={};int inside=0;
                    for(size_t t=0;t+2<m.tri.size();t+=3){
                        V p[3];float z[3],x[3],y[3];bool in=true;
                        for(int c=0;c<3;c++){p[c]=V(m.v[m.tri[t+c]].p.xyz)-l.eye;z[c]=dot(p[c],axis);if(z[c]<40||z[c]>dist+140){in=false;break;}}
                        if(!in)continue;
                        const float zn=std::min({z[0],z[1],z[2]});if(zn>dist+60)continue;
                        for(int c=0;c<3;c++){x[c]=dot(p[c],right)*dist/z[c];y[c]=dot(p[c],up)*dist/z[c];}
                        if(std::max({x[0],x[1],x[2]})<-WIDE||std::min({x[0],x[1],x[2]})>WIDE||std::max({y[0],y[1],y[2]})<-DOWN||std::min({y[0],y[1],y[2]})>UP)continue;
                        const float area=(x[1]-x[0])*(y[2]-y[0])-(x[2]-x[0])*(y[1]-y[0]);if(fabsf(area)<1e-4f)continue;
                        for(int g=0;g<N*N;g++){
                            const float px=mix(-WIDE,WIDE,(g%N)/(N-1.f)),py=mix(-DOWN,UP,(g/N)/(N-1.f));
                            const float a=((x[1]-px)*(y[2]-py)-(x[2]-px)*(y[1]-py))/area,b=((x[2]-px)*(y[0]-py)-(x[0]-px)*(y[2]-py))/area,c=1-a-b;
                            if(a<0||b<0||c<0)continue;const float d=a*z[0]+b*z[1]+c*z[2];
                            if(d<limit)hit[g]=true;
                            if(j!=k){const V q=axis*d+right*(px*d/dist)+up*(py*d/dist)-to+n*38-up*-28;if(dot(q,q)<sq(62))inside++;}
                        }
                    }
                    int covered=0;for(bool b:hit)covered+=b;told[j]={covered/float(N*N),inside};
                });
                for(int j=0;j<cast;j++){const auto [share,inside]=found[j];
                    auto note=[&](int kind,float how){Run& r=open[{f.shot,k,j,kind}];if(r.a<0)r.a=i;r.b=i;r.most=std::max(r.most,how);};
                    if(share>.10f)note(0,share);
                    if(inside>2)note(1,0);
                }
            }
        }
        close(i);
    }
    close(1<<30);
}

// Somebody at the side of the picture: the edge goes through the face, only a sleeve is in it, or half of the body is outside. Three looks a second.
inline void cropped(Show& show,int from,int count){
    Reel reel(show,1);const int cast=show.cast(),end=std::min(int(show.duration()*30),from+count);
    struct Run {int a=-1,b=-1;float most=0;};std::map<std::tuple<int,int,int>,Run> open; // shot, who, 0 through the face, 1 no face, 2 half outside
    auto close=[&](int now){for(auto it=open.begin();it!=open.end();){if(now-it->second.b<=20){++it;continue;}
        auto [shot,who,kind]=it->first;const Run& r=it->second;
        if(r.b-r.a>=10)printf("%s %8.2f to %7.2f s  part %2d  %s\n",show.aspect>1?"16:9":"9:16",r.a/30.f,r.b/30.f,who,kind?(string(kind==1?"only ":"the face and ")+std::to_string(int(r.most*100+.5f))+(kind==1?"% of the body in the picture, no face":"% of the body in the picture")).c_str():"the edge of the picture goes through the face");
        it=open.erase(it);}fflush(stdout);};
    for(int i=from;i<end;i+=10){
        auto& f=reel.frame(i);const Lens& l=f.lens;const V back=unit(l.eye-l.target),r0=unit(cross(Y,back)),u0=cross(back,r0);const float far_=len(l.eye-l.target);
        auto seen=[&](V p,float& x,float& y,float& size){V to=p-l.eye;float deep=-dot(to,back);if(deep<100)return false;float half=l.width*.5f*deep/far_;x=dot(to,r0)/half;y=dot(to,u0)/(half/show.aspect);size=1/half;return true;};
        for(int k=0;k<cast;k++){
            V sum{};int c=0;bool one=true;for(auto& v:reel.parts[k].v)if(int(v.p.w)==EYE){V q=v.p.xyz;if(c&&len(sum/float(c)-q)>130)one=false;sum+=q;c++;}
            for(auto& e:reel.parts[k].eyes){if(c&&len(sum/float(c)-e.at)>130)one=false;sum+=e.at;c++;}
            if(!c||!one)continue;
            const V head=sum/float(c);float x,y,size;if(!seen(head,x,y,size)||fabsf(y)>1.1f)continue;
            const float w=85*size;if(w<.02f)continue;
            int kind=fabsf(x)<1-w*.8f?2:fabsf(x)<1+w?0:1;float share=0;if(kind==2&&fabsf(x)<.6f)continue;
            size_t in=0,all=0;for(size_t n=0;n<reel.parts[k].v.size();n+=7){V q=reel.parts[k].v[n].p.xyz;if(len(q-head)>2200)continue;all++;float a,b,z;if(seen(q,a,b,z)&&fabsf(a)<.99f&&(kind==2||fabsf(b)<.99f))in++;}
            share=all?in/float(all):0;if(share<.02f||(kind==2&&share>.6f))continue;
            Run& r=open[{f.shot,k,kind}];if(r.a<0)r.a=i;r.b=i;r.most=std::max(r.most,share);
        }
        close(i);
    }
    close(1<<30);
}

// One look at the middle of every shot, both shapes. Give the light a wider or better centred map (Rig::cover) where this says so and a line shows.
inline void edges(Show& show){
    const int end=int(show.duration()*30);
    for(float aspect:{16/9.f,9/16.f}){
        show.aspect=aspect;OPENING=aspect;Reel reel(show,1);int from=0;
        for(int i=1;i<=end;i++){if(i<end&&show.shot(i/30.f)==show.shot(from/30.f))continue;
            const int mid=(from+i)/2;from=i;auto& f=reel.frame(mid);const Light& L=f.light;const Lens& l=f.lens;const Frame fr=l.frame();const float D=len(l.eye-l.target),W=l.width*.5f,H=W/aspect;
            vector<Frame> sides;for(V key:softBox(L.key))sides.push_back(Frame::look(L.center,key,fabsf(unit(key).y)>.97f?Z:Y));const Q* q=&L.lamps[0];const V lamp{q[0].x,q[0].y,q[0].z},axis{q[1].x,q[1].y,q[1].z};
            // a small picture by hand: the nearest surface behind each of its points, so what stands in front hides what is behind
            const int GW=96,GH=int(GW/aspect);struct Hit {float z=1e9f;V p{},n{};};vector<Hit> hit(GW*GH);
            for(auto& g:reel.parts)for(size_t k=0;k+2<g.tri.size();k+=3){
                float sx[3],sy[3],sz[3];bool skip=false;for(int j=0;j<3;j++){const V d=V(g.v[g.tri[k+j]].p.xyz)-l.eye;sz[j]=-dot(d,fr.z);if(sz[j]<100){skip=true;break;}sx[j]=(dot(d,fr.x)*D/(W*sz[j])*.5f+.5f)*GW;sy[j]=(.5f-dot(d,fr.y)*D/(H*sz[j])*.5f)*GH;}
                if(skip)continue;const float area=(sx[1]-sx[0])*(sy[2]-sy[0])-(sx[2]-sx[0])*(sy[1]-sy[0]);if(fabsf(area)<1e-6f)continue;
                const int x0=std::max(0,int(ceilf(std::min({sx[0],sx[1],sx[2]})-.5f))),x1=std::min(GW-1,int(floorf(std::max({sx[0],sx[1],sx[2]})-.5f))),y0=std::max(0,int(ceilf(std::min({sy[0],sy[1],sy[2]})-.5f))),y1=std::min(GH-1,int(floorf(std::max({sy[0],sy[1],sy[2]})-.5f)));
                for(int y=y0;y<=y1;y++)for(int x=x0;x<=x1;x++){const float px=x+.5f,py=y+.5f,u=((px-sx[0])*(sy[2]-sy[0])-(sx[2]-sx[0])*(py-sy[0]))/area,w=((sx[1]-sx[0])*(py-sy[0])-(px-sx[0])*(sy[1]-sy[0]))/area;if(u<0||w<0||u+w>1)continue;
                    const float iz=(1-u-w)/sz[0]+u/sz[1]+w/sz[2],z=1/iz;Hit& h=hit[y*GW+x];if(z>=h.z)continue;const float a0=(1-u-w)/sz[0]*z,a1=u/sz[1]*z,a2=w/sz[2]*z;
                    const Vertex &A=g.v[g.tri[k]],&B=g.v[g.tri[k+1]],&C=g.v[g.tri[k+2]];h={z,V(A.p.xyz)*a0+V(B.p.xyz)*a1+V(C.p.xyz)*a2,V(A.n.xyz)*a0+V(B.n.xyz)*a1+V(C.n.xyz)*a2};}
            }
            // The shadows as they'd fall on a map without an end, and which of them the real one leaves out: on one side of its edge shadow, on the other none.
            const Frame& s=sides[0];auto place=[&](V p){return V{dot(p-L.center,s.x),dot(p-L.center,s.y),dot(p-L.center,s.z)};};
            auto lit=[&](const Hit& h){return h.z<1e8f&&dot(h.n,L.key)>.02f&&!(len(lamp)>1&&dot(unit(h.p-lamp),axis)<q[1].w);};
            float need=0;for(auto& h:hit)if(lit(h)){const V a=place(h.p);need=std::max({need,fabsf(a.x),fabsf(a.y)});}
            if(need<L.span*.8f)continue;
            constexpr int M=700;const float mm=need*1.02f*2/M;vector<float> top(M*M,-1e9f);
            for(auto& g:reel.parts)for(size_t k=0;k+2<g.tri.size();k+=3){
                const int kind=int(g.v[g.tri[k]].p.w+.5f);if(kind>=32||kind==13||kind==27)continue; // glass and glow cast none
                V a[3];for(int j=0;j<3;j++){a[j]=place(V(g.v[g.tri[k+j]].p.xyz));a[j].x=a[j].x/mm+M*.5f;a[j].y=a[j].y/mm+M*.5f;}
                const float area=(a[1].x-a[0].x)*(a[2].y-a[0].y)-(a[2].x-a[0].x)*(a[1].y-a[0].y);if(fabsf(area)<1e-6f)continue;
                const int x0=std::max(0,int(ceilf(std::min({a[0].x,a[1].x,a[2].x})-.5f))),x1=std::min(M-1,int(floorf(std::max({a[0].x,a[1].x,a[2].x})-.5f))),y0=std::max(0,int(ceilf(std::min({a[0].y,a[1].y,a[2].y})-.5f))),y1=std::min(M-1,int(floorf(std::max({a[0].y,a[1].y,a[2].y})-.5f)));
                for(int y=y0;y<=y1;y++)for(int x=x0;x<=x1;x++){const float px=x+.5f,py=y+.5f,u=((px-a[0].x)*(a[2].y-a[0].y)-(a[2].x-a[0].x)*(py-a[0].y))/area,w=((a[1].x-a[0].x)*(py-a[0].y)-(px-a[0].x)*(a[1].y-a[0].y))/area;if(u<0||w<0||u+w>1)continue;
                    const float z=a[0].z*(1-u-w)+a[1].z*u+a[2].z*w;if(z<2*L.span)top[y*M+x]=std::max(top[y*M+x],z);} // what is further up the beam isn't in the map either
            }
            int out=0;V sum{};
            for(auto& h:hit){if(!lit(h))continue;
                float far=0;for(auto& f:sides)far=std::max({far,fabsf(dot(h.p-L.center,f.x)),fabsf(dot(h.p-L.center,f.y))});if(far<L.span*.998f)continue;
                const V a=place(h.p+h.n*20);const int x=int(a.x/mm+M*.5f),y=int(a.y/mm+M*.5f);if(x<0||y<0||x>=M||y>=M||top[y*M+x]<a.z+60)continue;
                out++;sum+=h.p;}
            if(out>GW*GH/200)printf("%s %8.2f s  %4.1f%% of the picture has lost a shadow past the map (half as wide as %.0f, %.0f would do), about %.0f,%.0f,%.0f\n",aspect>1?"16:9":"9:16",mid/30.f,100.f*out/(GW*GH),L.span,need*1.12f,sum.x/out,sum.y/out,sum.z/out);
            fflush(stdout);
        }
    }
}

// A line of words the edge of the picture goes through, big enough to read, for a third of a second or more. Three looks a second.
inline void signs(Show& show,int from,int count){
    Reel reel(show,1);const int end=std::min(int(show.duration()*30),from+count);const auto& lines=Brush::lines();constexpr int PAGE=PrintShop::w,NX=7,NY=3;
    vector<vector<int>> on;for(int i=0;i<int(lines.size());i++){if(int(on.size())<=lines[i].page)on.resize(lines[i].page+1);on[lines[i].page].push_back(i);}
    struct Run {int a=-1,b=-1;float least=1;string edge;};std::map<std::tuple<int,int,int>,Run> open; // shot, line, which copy of it
    auto close=[&](int now){for(auto it=open.begin();it!=open.end();){if(now-it->second.b<=20){++it;continue;}
        const Run& r=it->second;if(r.b-r.a>=10)printf("%s %8.2f to %7.2f s  %3d%% in the picture, cut at the %s: %s\n",show.aspect>1?"16:9":"9:16",r.a/30.f,r.b/30.f,int(r.least*100+.5f),r.edge.c_str(),lines[std::get<1>(it->first)].said.c_str());
        it=open.erase(it);}fflush(stdout);};
    for(int i=from;i<end;i+=10){
        auto& f=reel.frame(i);const Lens& l=f.lens;const Frame fr=l.frame();const float D=len(l.eye-l.target),W=l.width*.5f,H=W/show.aspect;
        struct Sight {int n=0,in=0,edge[4]={};float low=1e9f,high=-1e9f;};std::map<std::pair<int,int>,Sight> sights;std::map<std::pair<int,int>,int> copies;
        for(auto& g:reel.parts)for(size_t k=0;k+2<g.tri.size();k+=3){
            const Vertex* v[3]={&g.v[g.tri[k]],&g.v[g.tri[k+1]],&g.v[g.tri[k+2]]};const int kind=int(v[0]->p.w+.5f)%32;if(kind!=PRINT&&kind!=DISPLAY)continue;
            const int page=int(v[0]->uv.z+.5f);if(page<0||page>=int(on.size()))continue;
            P q[3];for(int j=0;j<3;j++)q[j]=P{v[j]->uv.x*PAGE,v[j]->uv.y*PAGE};
            const float x0=std::min({q[0].x,q[1].x,q[2].x}),x1=std::max({q[0].x,q[1].x,q[2].x}),y0=std::min({q[0].y,q[1].y,q[2].y}),y1=std::max({q[0].y,q[1].y,q[2].y});
            const float area=(q[1].x-q[0].x)*(q[2].y-q[0].y)-(q[2].x-q[0].x)*(q[1].y-q[0].y);if(fabsf(area)<1e-3f)continue;
            for(int n:on[page]){const auto& L=lines[n];if(L.x>x1||L.x+L.w<x0||L.y>y1||L.y+L.h<y0)continue;
                for(int s=0;s<NX*NY;s++){const float x=L.x+L.w*(s%NX+.02f)/(NX-.96f),y=L.y+L.h*(s/NX+.02f)/(NY-.96f);if(x<x0||x>x1||y<y0||y>y1)continue;
                    const float b=((x-q[0].x)*(q[2].y-q[0].y)-(q[2].x-q[0].x)*(y-q[0].y))/area,c=((q[1].x-q[0].x)*(y-q[0].y)-(x-q[0].x)*(q[1].y-q[0].y))/area;if(b<0||c<0||b+c>=1)continue;
                    const V at=V(v[0]->p.xyz)*(1-b-c)+V(v[1]->p.xyz)*b+V(v[2]->p.xyz)*c,d=at-l.eye;const float z=-dot(d,fr.z);if(z<100)continue;
                    const float px=dot(d,fr.x)*D/(W*z),py=dot(d,fr.y)*D/(H*z);Sight& o=sights[{n,copies[{n,s}]++}];
                    o.n++;const bool in=fabsf(px)<1&&fabsf(py)<1;o.in+=in;if(!in)o.edge[fabsf(px)>fabsf(py)?(px<0?0:1):(py<0?2:3)]++;o.low=std::min(o.low,py);o.high=std::max(o.high,py);}
            }
        }
        for(auto& [who,o]:sights){if(o.n<NX*NY*2/3||o.high-o.low<.03f)continue;const float in=o.in/float(o.n);if(in<.12f||in>.97f)continue;
            Run& r=open[{f.shot,who.first,who.second}];if(r.a<0)r.a=i;r.b=i;if(in<=r.least){r.least=in;const int m=int(std::max_element(o.edge,o.edge+4)-o.edge);r.edge=(const char*[]){"left","right","bottom","top"}[m];}}
        close(i);
    }
    close(1<<30);
}
} // namespace jf::numbers
