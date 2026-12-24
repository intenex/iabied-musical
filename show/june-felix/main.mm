#include "render.hpp"
#include "sequence.hpp"
#include <chrono>
#include <iostream>
#include <memory>
#include <sstream>
using namespace jf;
using Clock=std::chrono::steady_clock;
#ifdef JF_CURTAIN
#include "curtain/call.hpp"
using CameraRun=Playback<curtain::Call>;
#else
using CameraRun=Sequence;
#endif

size_t setUp(Renderer& film){
    Mesh room;
    Apartment home(room);
    home.fixed();
#ifdef JF_CURTAIN
    film.prepare(room,curtain::buildStreet,[&](Mesh& m){curtain::fitInterior(m,home.mount);});
#else
    film.prepare(room);
#endif
    return room.v.size();
}

void shoot(int argc,const char** argv){
#ifdef JF_CURTAIN
    if(argc==2&&string(argv[1])=="--cuts"){
        Take take("20");
        curtain::Edit edit(take);
        int previous=-1;
        for(size_t i=0;i<take.frames.size();i++){
            int angle=edit.angle(take.frames[i].time);
            if(angle!=previous)std::cout<<i<<"\n";
            previous=angle;
        }
        return;
    }
#endif
    int w=argc>1?atoi(argv[1]):960, h=argc>2?atoi(argv[2]):540,samples=argc>3?atoi(argv[3]):1;
    if(w<16||w>8192||h<16||h>8192||samples<1||samples>64)throw std::runtime_error("Bad raster size or sample count");
    Renderer film(w,h,2048);
    Lens lens;
    Light light;
    Mesh g;
    string mode=argc>4?argv[4]:"";
#ifndef JF_CURTAIN
    // The two cameras use the same sculpt, cloth and shutter velocities.
    // Render each with its own light transport, depth of field and cuts.
    // A pipe for each camera lets both encoders work as frames arrive.
    if(mode=="pair"){
        if(argc!=9||w<=h)throw std::runtime_error("pair ID START COUNT PORTRAIT_FD");
        int start=atoi(argv[6]),count=atoi(argv[7]),fd=atoi(argv[8]);
        if(start<0||count<1||int64_t(start)+count>50000||fd<3)
            throw std::runtime_error("Invalid two-camera range or descriptor");
        FILE* other=fdopen(fd,"wb");
        if(!other)throw std::runtime_error("Cannot open portrait pipe");
        figure::Dresser::lead=1<<20; // starting inside a scene: hang the clothes from the last cut on, as if it had played
        CameraRun current(argv[5],float(w)/h,samples);
        if(start+count>int(current.take.frames.size()))throw std::runtime_error("Past end of take");
        Renderer upright(h,w,2048);
        setUp(film);
        setUp(upright);
        Coverage portrait(current.take,float(h)/w);
        auto t0=Clock::now();
        double cpu=0,sync=0;
        for(int k=0;k<count;k++){
            auto begin=Clock::now();
            int i=start+k;
            auto& b=current.prepare(i);
            const auto& action=current.take.at(i);
            auto& shutter=current.exposure;
            cpu+=std::chrono::duration<double>(Clock::now()-begin).count();
            auto wait=Clock::now();
            if(film.pending)film.queueFrame(stdout);
            sync+=std::chrono::duration<double>(Clock::now()-wait).count();
            film.render(b.mesh,b.lens,b.light,samples,action.time,&shutter);
            // render() has copied the uniforms and the shared velocities.
            // Keep each shutter on its own side of the cut.
            Lens lens=portrait.cover(action);
            auto neighbor=[&](int frame,Light& light){
                auto& a=current.take.at(frame);
                auto c=portrait.cover(a);
                light=portrait.lights(a,c);
                if(portrait.shot(action).start!=portrait.shot(a).start||
                    dot(lens.frame().z,c.frame().z)<.966f||
                    fabsf(c.width/lens.width-1)>.075f||
                    len(c.eye-lens.eye)>.14f*lens.width)return lens;
                return c;
            };
            shutter.before=neighbor(i-1,shutter.prior);
            shutter.after=neighbor(i+1,shutter.next);
            wait=Clock::now();
            if(upright.pending)upright.queueFrame(other);
            sync+=std::chrono::duration<double>(Clock::now()-wait).count();
            upright.render(b.mesh,lens,portrait.lights(action,lens),samples,action.time,&shutter);
            if(k+1==count){
                film.write(stdout);
                upright.write(other);
            }
            if((k+1)%60==0||k+1==count){
                double ms=1000./(k+1);
                fprintf(stderr,"%s %d/%d   %.1f ms/pair   %.1f geometry %.1f wait\n",
                        argv[5],k+1,count,ms*std::chrono::duration<double>(Clock::now()-t0).count(),cpu*ms,sync*ms);
            }
        }
        if(fclose(other)||fflush(stdout))throw std::runtime_error("Two-camera write failed");
        return;
    }
#endif
    // Scout a lens anywhere on the set. Use a four-bit cast mask to
    // inspect hidden props, or keep the current blocking for a new angle.
    if(mode=="view"){
        if(argc<14)throw std::runtime_error("view ID SECOND EX EY EZ TX TY TZ WIDTH [APERTURE] [CAST]");
        string name=argv[5];
        if(name.empty()||name.find_first_not_of("abcdefghijklmnopqrstuvwxyz0123456789~-")!=string::npos)
            throw std::runtime_error("Invalid take name");
        auto read=[&](int i){
            float n=atof(argv[i]);
            if(!std::isfinite(n)||fabsf(n)>30000)throw std::runtime_error("Bad coordinate");
            return n;
        };
        lens.eye={read(7),read(8),read(9)};
        lens.target={read(10),read(11),read(12)};
        lens.width=read(13);lens.focus=len(lens.eye-lens.target);
        lens.aperture=argc>14?read(14):2;
        if(lens.width<1||lens.focus<1||lens.aperture<0)throw std::runtime_error("Bad lens");
        int cast=argc>15?atoi(argv[15]):15;
        setUp(film);
        CameraRun src(name,float(w)/h,1);
        int i=int(roundf(read(6)*src.take.fps));
        if(i<0||i>=int(src.take.frames.size()))throw std::runtime_error("Frame out of bounds");
        auto& a=src.take.frames[i];
        for(int r=0;r<4;r++)if(!(cast&(1<<r)))a.actor[r].visible=false;
        auto& b=src.frame(i);
        film.render(b.mesh,lens,src.cam.lights(a,lens),samples,a.time);
        film.write(stdout);return;
    }
    if(mode=="scene"||mode=="scan"||mode=="scout"){
        if(getenv("JF_DRAFT"))figure::Dresser::draft(); // rough folds, four times as fast: framing and acting only (sheet.sh)
        auto roomPoints=setUp(film);
        std::unique_ptr<CameraRun> current;
        size_t verts=0;
        auto paint=[&](const string& id,int i,const Lens *custom=nullptr){
            if(id.empty()||id.find_first_not_of("abcdefghijklmnopqrstuvwxyz0123456789~-")!=string::npos)
                throw std::runtime_error("Invalid take name");
            if(!current||id!=current->take.id)current=std::make_unique<CameraRun>(id,float(w)/h,samples);
            if(i<0||i>=int(current->take.frames.size()))throw std::runtime_error("Frame out of bounds");
            auto& b=custom?current->frame(i):current->prepare(i);
            verts=b.mesh.v.size()+roomPoints;
            // CPU builds N+1 while Metal develops N.
            if(film.pending)film.queueFrame(stdout);
            const auto& a=current->take.at(i);
            if(custom)film.render(b.mesh,*custom,current->cam.lights(a,*custom),samples,a.time);
            else film.render(b.mesh,b.lens,b.light,samples,a.time,&current->exposure);
        };
        if(mode=="scout"){
            // Beat boards. Reuse geometry across lenses on one frame and
            // shade each with its own lens-dependent lighting and focus.
            string id;int i;
            while(std::cin>>id){
                auto xyz=[](V& p){
                    float x,y,z;
#ifdef JF_CURTAIN
                    constexpr float extent=2400000;
#else
                    constexpr float extent=30000;
#endif
                    if(!(std::cin>>x>>y>>z)||!std::isfinite(x+y+z)
                        ||std::max({fabsf(x),fabsf(y),fabsf(z)})>extent)
                        throw std::runtime_error("Bad scout point");
                    p={x,y,z};
                };
                if(!(std::cin>>i))throw std::runtime_error("Expected frame index");
                xyz(lens.eye);xyz(lens.target);
                lens.focus=len(lens.eye-lens.target);
                if(!(std::cin>>lens.width>>lens.aperture)||!std::isfinite(lens.width+lens.aperture)
                   ||lens.width<1||lens.width>30000||lens.focus<1||lens.aperture<0||lens.aperture>30000)
                    throw std::runtime_error("Bad scout lens");
                paint(id,i,&lens);
            }
            if(!std::cin.eof())throw std::runtime_error("Expected scout row");
            if(film.pending)film.write(stdout);
            return;
        }
        if(mode=="scan"){
            string id;int i;
            while(std::cin>>id>>i)paint(id,i);
            if(film.pending)film.write(stdout);
            if(!std::cin.eof())throw std::runtime_error("Expected ID FRAME pairs");
            return;
        }
        if(argc<8)throw std::runtime_error("scene ID START COUNT [STEP]");
        int start=atoi(argv[6]),count=atoi(argv[7]),step=argc>8?atoi(argv[8]):1;
        if(start<0||step<1||count<1||start+int64_t(count-1)*step>=50000)throw std::runtime_error("Frames out of bounds");
        if(count>=10&&step==1)figure::Dresser::lead=1<<20; // clothes remember everything since the last cut
        auto t0=Clock::now();
        for(int k=0;k<count;k++){
            paint(argv[5],start+k*step);
            if(k==count-1)film.write(stdout);
            if(count>=10&&((k+1)%120==0||k+1==count)){
                double ms=std::chrono::duration<double>(Clock::now()-t0).count()*1000/(k+1);
                fprintf(stderr,"%s %d/%d   %.1f ms/frame   %zu vertices\n",argv[5],k+1,count,ms,verts);
            }
        }
        return;
    }
    if(mode=="grips"||mode=="feet"){
        std::unique_ptr<CameraRun> seq;
        string id;
        float t,yaw,pitch,width;
        int role,side;
        while(std::cin>>id>>t>>role>>side>>yaw>>pitch>>width){
            if(id.find_first_not_of("abcdefghijklmnopqrstuvwxyz0123456789~-")!=string::npos
               ||role<0||role>3||side<0||side>1||width<10||width>4000||!std::isfinite(t))
                throw std::runtime_error("Invalid grip study");
            if(!seq||id!=seq->take.id)seq=std::make_unique<CameraRun>(id,float(w)/h,1);
            auto& f=seq->frame(lroundf(t*seq->take.fps));
            const auto& p=seq->take.at(f.index).actor[role];
            if(!p.visible)throw std::runtime_error("Not on stage");
            auto& d=p.finger[side];
            auto wrist=p.bone[side?WRIST_R:WRIST_L];
            V center=mix(wrist.o,d[1][2].xyz,.668f);
            Frame l=f.lens.frame().turn(Y,yaw*deg).turn(X,-pitch*deg);
            if(mode=="feet"){
                auto foot=p.bone[side?FOOT_R:FOOT_L];
                center=foot.at({0,1,38});
                l=Frame::look(center,foot.z*V{1,0,1}).turn(Y,yaw*deg).turn(X,-pitch*deg);
            }
            lens.eye=center+l.z*651;lens.target=center;
            lens.width=width;lens.focus=651;lens.aperture=.045;
            light=f.light;
            light.center=lens.target;
            light.span=308;
            light.key=l.dir(V{-.63f,.87f,.951f});
            light.rim=l.dir(V{.85f,.25f,-.39f});
            light.keyRGB={1.74f,1.49f,1.27f};light.skyRGB={.32f,.34f,.419f};
            light.exposure=.613f;
            film.render(f.mesh,lens,light,samples,t);
            film.write(stdout);
        }
        if(!std::cin.eof())throw std::runtime_error("Expected ID SECOND ROLE HAND YAW PITCH WIDTH");
        return;
    }
    if(mode=="blocking"){
        // Check screen direction and silhouettes in the edit's lenses.
        // Only the cast, table, chairs and props go on the studio floor.
        std::unique_ptr<Take> current;
        string line;
        while(std::getline(std::cin,line)){
            std::istringstream row(line);
            string id,extra;
            int frame;
            if(!(row>>id>>frame)||row>>extra||frame<0||
               id.find_first_not_of("abcdefghijklmnopqrstuvwxyz0123456789~-")!=string::npos)
                throw std::runtime_error("Expected ID FRAME");
            if(!current||current->id!=id){
                current=std::make_unique<Take>(id);
                Book::prepare(*current);
            }
            if(current->fps!=30||frame>=int(current->frames.size()))
                throw std::runtime_error("Blocking frame outside take");
            Coverage camera(*current,float(w)/h);
            const auto& a=current->at(frame);
            lens=camera.cover(a);
            g.reset();
            for(Role role:{JUNE,FELIX,OKAFOR,ADA})if(a.actor[role].visible)
                Costume(g,role,a.actor[role]).build();
            Apartment furniture(g);
            furniture.table();
            for(int i:{0,1})furniture.chair(a.chair[i],i!=0);
            // The counter and stove aren't on this stage. Leave their
            // dressing off until a hand carries it into the scene.
            Action dressed=a;
            auto stored=[&](Item item,V rest){
                auto& prop=dressed.prop[item];
                if(prop.visible&&len(prop.model.o-rest)<4)prop.visible=false;
            };
            stored(KETTLE,V{1270,956,-1850});
            stored(PLATE,V{750,900,-1930});
            stored(SANDWICH,V{750,912,-1930});
            Props(g).build(dressed,id=="00");
            Frame r=lens.frame();
            float sign=camera.shot(a).lead==FELIX?-1:1;
            light.center=lens.target;
            light.span=std::max(580.f,lens.width*1.15f);
            light.key=r.dir(V{sign*.78f,.84f,.95f});
            light.rim=r.dir(V{-sign,.35f,-.57f});
            light.exposure=.67f;
            film.render(g,lens,light,samples,a.time);
            film.write(stdout);
        }
        return;
    }
    if(mode=="study"||mode=="details"||mode=="rehearsal"){
        std::unique_ptr<Take> current;
        auto closeup=[&](const string& shot,float t,int actor,float azimuth,float width,float y,
                         int anchor=-1,int prop=-1,float pan=0,float elevation=0){
            if(shot.empty()||shot.find_first_not_of("abcdefghijklmnopqrstuvwxyz0123456789~-")!=string::npos
               ||actor<0||actor>=4||width<=0||!std::isfinite(t))throw std::runtime_error("Invalid study");
            if(!current||shot!=current->id){
                current=std::make_unique<Take>(shot);rehearse(*current);
            }
            Role id=Role(actor);
            if(mode=="rehearsal"&&(current->fps!=30||t*current->fps>=current->frames.size()-.5f))
                throw std::runtime_error("Rehearsal frame outside take");
            const auto& a=current->sec(t);
            auto& p=a.actor[id];
            if(!p.visible)throw std::runtime_error("Not on stage");
            g.reset();
            Costume(g,id,p).build();
            float yaw=azimuth*deg;
            V mark=a.mark(id);
            V d=unit(rot(p.bone[HEAD].z,Y,-yaw)*V{1,0,1});
            lens.target=mark-Y*(width*.116f);
            lens.eye=lens.target+d*(width*1.58f)+Y*54;
            lens.width=width;lens.focus=len(a.eyes(id)-lens.eye);
            lens.aperture=7;
            if(mode=="details"){
                auto head=p.skull(id);
                V target=head.at({0,y,75});
                V dir=unit(head.turn(Y,-yaw).z);
                lens.target=target;lens.eye=target+dir*720;
                lens.focus=720;lens.aperture=.82;
            }
            if(mode=="rehearsal"){
                // Keep the lens and key still for the whole line. A
                // skull-mounted close-up hides changes of posture,
                // nods and the distance the eyes lead a turn.
                if(anchor<0||anchor>=int(current->frames.size())||!current->at(anchor).actor[id].visible)
                    throw std::runtime_error("Invalid rehearsal anchor");
                if(prop>=0){
                    if(prop>=COUNT||prop==TUMBLER||!a.prop[prop].visible)
                        throw std::runtime_error("Missing rehearsal prop");
                    Action held=a;
                    for(int j=0;j<COUNT;j++)held.prop[j].visible=j==prop;
                    Props(g).build(held,shot=="00");
                    if(prop==LAPTOP&&elevation<=0)Apartment(g).table();
                }
                // Back up for a broad gesture. Widening a face lens
                // in place exaggerates the hand nearest the camera.
                float distance=std::max(810.f,width*1.25f);
                if(elevation>0){
                    // Inserts stay on the table, so a hand can enter
                    // and leave the frame without the camera chasing it.
                    if(prop!=MUG&&prop!=MUG2&&prop!=LAPTOP)
                        throw std::runtime_error("Expected a table prop");
                    Apartment(g).table();
                    mark=current->at(anchor).prop[prop].model.o+Y*y;
                    lens.target=mark;
                    float tilt=elevation*deg;
                    lens.eye=mark+(rot(Z,Y,yaw)*cosf(tilt)+Y*sinf(tilt))*distance;
                }else{
                    auto head=current->at(anchor).actor[id].skull(id);
                    mark=head.o;
                    lens.target=head.at({0,y,70});
                    lens.eye=lens.target+unit(head.turn(Y,-yaw).z)*distance;
                }
                // Make room for an action beside the face without
                // following the moving hand or changing its perspective.
                V slide=lens.frame().x*pan;
                lens.target+=slide;
                lens.eye+=slide;
                lens.focus=distance;lens.aperture=elevation>0?.82f:1.44f;
            }
            auto r=lens.frame();
            light.center=mark;
            light.span=std::max(290.f,width*.94f);
            float sign=id==FELIX?-1:1;
            light.key=r.dir(V{sign*.78f,.84f,.95f});
            light.rim=r.dir(V{-sign,.35f,-.57f});
            light.exposure=.67f;
            film.render(g,lens,light,samples);
            film.write(stdout);
        };
        if(mode=="study"){
            if(argc<10)throw std::runtime_error("study ID SECOND ROLE YAW WIDTH");
            closeup(argv[5],atof(argv[6]),atoi(argv[7]),atof(argv[8]),atof(argv[9]),0);
        }else if(mode=="rehearsal"){
            string line;
            while(std::getline(std::cin,line)){
                std::istringstream row(line);
                string id,extra;int frame,role,anchor,prop;float az,width,y,pan=0,elevation=0;
                if(!(row>>id>>frame>>role>>az>>width>>y>>anchor>>prop)||frame<0||prop< -1||
                   !std::isfinite(az)||!std::isfinite(width)||!std::isfinite(y)||width>4000||
                   (!(row>>std::ws).eof()&&(!(row>>pan)||!std::isfinite(pan)||fabsf(pan)>width))||
                   (!(row>>std::ws).eof()&&(!(row>>elevation)||!(elevation>=0&&elevation<89)||row>>extra)))
                    throw std::runtime_error("Expected ID FRAME ROLE YAW WIDTH HEIGHT ANCHOR PROP [PAN [ELEVATION]]");
                closeup(id,frame/30.f,role,az,width,y,anchor,prop,pan,elevation);
            }
        }else{
            string id;float time,az,width,y;int role;
            while(std::cin>>id>>time>>role>>az>>width>>y)closeup(id,time,role,az,width,y);
            if(!std::cin.eof())throw std::runtime_error("Expected ID SECOND ROLE YAW WIDTH HEIGHT");
        }
        return;
    }
    Role role=Role(argc>4?atoi(argv[4]):0);
    float yaw=(argc>5?atof(argv[5]):16)*deg;
    float pitch=(argc>6?atof(argv[6]):0)*deg;
    Expression e;
    e.jaw=argc>7?atof(argv[7]):.13f;
    e.smile=argc>8?atof(argv[8]):0;
    e.cheek=e.smile*.75f;e.knit=.12f;e.inner=.34f;e.gazeX=-yaw*.10f;
    e.blink=argc>9?atof(argv[9]):0;
    g.f=Frame{}.turn(Y,yaw).turn(X,pitch);
    Head face(role,e);
    Groom(face,g).portrait();
    lens.eye={0,0,890};lens.target={0,10,0};lens.width=argc>10?atof(argv[10]):490;
    lens.focus=819;lens.aperture=1.85f;
    light.exposure=.72;
    auto t=Clock::now();
    for(int i=0;i<5;i++)film.render(g,lens,light,samples);
    fprintf(stderr,"%zu vertices, %.2f ms/frame\n",g.v.size(),std::chrono::duration<double>(Clock::now()-t).count()*200);
    film.write(stdout);
}
int main(int argc,const char** argv){
    @autoreleasepool{
        try{shoot(argc,argv);}catch(const std::exception& e){fprintf(stderr,"stage: %s\n",e.what());return 1;}
    }
    return 0;
}
