// Silent, full-resolution character studies. Each angle is drawn from the
// actual live rig, including both panels of the landscape turntable.
#include "render.hpp"
#include "portrait.hpp"
#include <memory>
#include <chrono>
using namespace jf;
using namespace jf::studio;

namespace {
struct FrameData {
    int index=-1;
    Pose p;
    Mesh g;
    LipRows lips;
};
struct Turn{
    Study actor;
    FrameData data[3];
    int width,height,samples;
    Exposure shutter;
    explicit Turn(Role who,int w,int h,int s):actor(who),width(w),height(h),samples(s){}
    FrameData& at(int frame){
        auto& a=data[frame%3];
        if(a.index!=frame){
            a.index=frame;
            a.p=actor.act(frame);
            a.g.reset();
            Costume(a.g,actor.id,a.p).build(true,&a.lips);
            cyclorama(a.g,actor.id,a.p);
        }
        return a;
    }
    void draw(Renderer& film,int frame,Study::Panel panel){
        int last=std::max(0,frame-1),next=std::min(frames-1,frame+1);
        if(view(last)!=view(frame))last=frame;
        if(view(next)!=view(frame))next=frame;
        auto& b=at(frame);
        auto& a=at(last);
        auto& c=at(next);
        float aspect=float(film.w)/film.h;
        auto lens=actor.cover(b.p,frame,panel,aspect);
        auto light=actor.lights(lens,frame,panel);
        shutter.before=actor.cover(a.p,last,panel,aspect);
        shutter.after=actor.cover(c.p,next,panel,aspect);
        shutter.prior=actor.lights(shutter.before,last,panel);
        shutter.next=actor.lights(shutter.after,next,panel);
        shutter.shutter=samples>=4?.36f:0;
        if(a.g.v.size()!=b.g.v.size()||a.g.v.size()!=c.g.v.size())
            throw std::runtime_error("Change in topology");
        auto& v=shutter.velocity;
        v.resize(b.g.v.size());
        for(int i=0;i<int(v.size());i++)v[i]=(c.g.v[i].p.xyz-a.g.v[i].p.xyz)*.5f;
        b.lips.expose(b.g,v,0,{a.p.bone[HEAD],b.p.bone[HEAD],c.p.bone[HEAD]});
        film.render(b.g,lens,light,samples,frame/30.f,&shutter);
    }
    void render(int from,int count,int step){
        int split=int(roundf(width*.351f))&~1;
        bool wide=width>height*1.25;
        int px=samples>8?2048:1024;
        std::unique_ptr<Renderer> single,left,right;
        vector<uint32_t> row(width);
        auto begin=std::chrono::steady_clock::now();
        for(int i=0;i<count;i++){
            int f=from+i*step;
            if(view(f)==1&&wide){
                if(!left){
                    single.reset();
                    left=std::make_unique<Renderer>(split,height,px);
                    right=std::make_unique<Renderer>(width-split,height,px);
                }
                draw(*left,f,Study::FIGURE);
                draw(*right,f,Study::BUST);
                left->ready();right->ready();
                auto *p=static_cast<const uint32_t*>(left->rgba.contents);
                auto *q=static_cast<const uint32_t*>(right->rgba.contents);
                for(int j=0;j<height;j++){
                    memcpy(row.data(),p,4*split);
                    memcpy(row.data()+split,q,4*(width-split));
                    row[split]=row[split-1]=0xff181310u;
                    if(fwrite(row.data(),4,width,stdout)!=size_t(width))throw std::runtime_error("Short write");
                    p+=split;q+=width-split;
                }
            }else{
                if(!single){
                    left.reset();right.reset();
                    single=std::make_unique<Renderer>(width,height,px);
                }
                draw(*single,f,view(f)==1?Study::FIGURE:Study::SINGLE);
                single->write(stdout);
            }
            if((i+1)%60==0||i==count-1){
                double s=std::chrono::duration<double>(std::chrono::steady_clock::now()-begin).count();
                fprintf(stderr,"%s %d/%d   %.1f ms/frame\n",castName[actor.id],i+1,count,1000*s/(i+1));
            }
        }
    }
};
void proof(Role who){
    Study actor(who);
    float bend=0,roll=0,drift=0,speed=0,change=0;
    V velocity[2][5]{};
    auto angle=[](V x,V y){return acosf(std::clamp(dot(x,y),-1.f,1.f))*180/jf::pi;};
    auto distance=[&](float expected,float measured){
        if(!std::isfinite(measured))throw std::runtime_error("Non-finite joint");
        drift=std::max(drift,fabsf(expected-measured));
    };
    auto prev=actor.act(0);
    for(int i=0;i<frames;i++){
        auto p=actor.act(i);
        auto& bind=actor.neutral;
        for(int j=0;j<2;j++){
            int w=j?WRIST_R:WRIST_L;
            auto& a=p.bone[w];
            for(int k:{w-1,w}){
                distance(len(bind.bone[k].o-bind.bone[k-1].o),len(p.bone[k].o-p.bone[k-1].o));
            }
            for(int digit=0;digit<5;digit++)for(int k=1;k<4;k++){
                auto& rest=bind.finger[j][digit];
                auto& finger=p.finger[j][digit];
                distance(len(rest[k].xyz-rest[k-1].xyz),len(finger[k].xyz-finger[k-1].xyz));
            }
            V forearm=unit(a.o-p.bone[w-1].o);
            bend=std::max(bend,angle(forearm,a.z));
            if(i&&view(i-1)==view(i)){
                auto& last=prev.bone[w];
                // The trace measures the whole rotation, including a
                // twist about the finger axis on a forward swing.
                float trace=dot(a.x,last.x)+dot(a.y,last.y)+dot(a.z,last.z);
                roll=std::max(roll,acosf(std::clamp((trace-1)*.5f,-1.f,1.f))/deg);
                for(int n=0;n<5;n++){
                    V d=p.finger[j][n][3].xyz-prev.finger[j][n][3].xyz;
                    speed=std::max(speed,len(d));
                    if(i>1&&view(i-2)==view(i))change=std::max(change,len(d-velocity[j][n]));
                    velocity[j][n]=d;
                }
            }
        }
        prev=p;
    }
    printf("%s  %d frames  wrist %.1f deg  rotation %.1f deg/frame  fingertip %.1f mm/frame"
           "  acceleration %.1f mm/frame^2  length error %.4f mm\n",
        castName[who],frames,bend,roll,speed,change,drift);
    if(bend>55||roll>12||drift>.045f||speed>62||change>12)
        throw std::runtime_error("Arm trajectory outside the tested range");
}
void shoot(int argc,const char** argv){
    if(argc==2&&string(argv[1])=="--check"){
        for(auto who:{JUNE,FELIX,OKAFOR,ADA})proof(who);
        return;
    }
    if(argc!=7&&argc!=8)throw std::runtime_error("studio W H SAMPLES ACTOR FRAME COUNT [STEP]");
    int width=atoi(argv[1]),height=atoi(argv[2]),samples=atoi(argv[3]),f=atoi(argv[5]),count=atoi(argv[6]);
    int step=argc==8?atoi(argv[7]):1;
    if(width<90||height<90||width>8192||height>8192||samples<1||samples>64||f<0||f>=frames||
       step<1||step>frames||count<1||count>frames||f+(count-1)*step>=frames)
        throw std::runtime_error("Invalid raster or frame selection");
    Turn(castRole(argv[4]),width,height,samples).render(f,count,step);
}
}
int main(int argc,const char** argv){
    @autoreleasepool{
        try{shoot(argc,argv);}catch(const std::exception& e){fprintf(stderr,"studio: %s\n",e.what());return 1;}
    }
}
