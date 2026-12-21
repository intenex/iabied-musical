// A portable edition of the kitchen for the Blender timeline. Reuse the
// surfaces, hinge centres, direction and lenses from the native films.
#import <Foundation/Foundation.h>
#include "apartment.hpp"
#include "coverage.hpp"
#include "direction.hpp"
#include "print.hpp"
#include <filesystem>
#include <set>
#ifdef JF_CURTAIN
#include "curtain/call.hpp"
#include "curtain/passage.hpp"
#include "curtain/coast.hpp"
#endif
#include "library/record.hpp"

namespace fs=std::filesystem;
using namespace jf;

namespace {
Frame entry(){return Frame{{2300,0,-700}}.turn(Y,-jf::pi*.5f);}
Frame timepiece(){return entry().offset({1123,2089,0});}
Frame windowPivot(float u){return Frame{{-1045,938,-2304}}.turn(Y,u*1.07f);}
Frame seat(V p){return Frame{{p.x,0,p.y}}.turn(Y,p.z);}

struct Kit {
    fs::path folder;
    Mesh mesh;
    Apartment room{mesh};
    Props props{mesh};
    Dressing dress{mesh};
    std::set<string> names;
    size_t points=0;
    explicit Kit(fs::path dir):folder(dir){
        for(auto sub:{"objects","pages","motion"})fs::create_directories(folder/sub);
        // The close-up palms and fingertips use their own points of
        // contact. Guard against combining the two rig editions.
        const string edition=highDetail?"Close-up":"Standard";
        write(folder/"edition",edition.data(),edition.size());
    }
    static void write(const fs::path& path,const void* ptr,size_t n){
        std::ofstream file(path,std::ios::binary);
        file.write((const char*)ptr,n);
        if(!file)throw std::runtime_error("Cannot write "+path.string());
    }
    // The basis change lets an animator swing the freezer door or rotate a
    // chair about its own feet. All vertices and normals stay in local space.
    void part(string name,Frame pivot={},bool triangles=false){
        if(!names.insert(name).second||mesh.v.empty()||mesh.tri.size()%(triangles?3:6))
            throw std::runtime_error("Bad part "+name);
        for(auto& v:mesh.v){
            v.p.xyz=pivot.local(v.p.xyz);
            V n=v.n.xyz;
            v.n.xyz=V{dot(pivot.x,n),dot(pivot.y,n),dot(pivot.z,n)};
        }
        std::ofstream f(folder/"objects"/(name+".jfm"),std::ios::binary);
        uint32_t header[]={uint32_t(mesh.v.size()),uint32_t(mesh.tri.size()),0};
        f.write(triangles?"JFT1":"JFM1",4);
        f.write((const char*)header,sizeof(header));
        f.write((const char*)mesh.v.data(),sizeof(Vertex)*mesh.v.size());
        f.write((const char*)mesh.tri.data(),sizeof(uint32_t)*mesh.tri.size());
        if(!f)throw std::runtime_error("Writing "+name);
        points+=mesh.v.size();
        mesh.reset();
    }
    void stage(){
        room.table();part("Dining table");
        room.pendant();part("Pendant");
        room.shell();part("Rooms and rug");
        // Detach the last section of the window assembly so that the
        // street can be hidden during blocking without losing the interior.
        room.window();
        Mesh street;
        Skyline(street).build();
        if(mesh.v.size()<=street.v.size()||mesh.tri.size()<=street.tri.size())
            throw std::runtime_error("Skyline missing");
        size_t start=mesh.v.size()-street.v.size();
        for(size_t i=0;i<street.v.size();i++)
            if(len(mesh.v[start+i].p.xyz-street.v[i].p.xyz)>.001f)
                throw std::runtime_error("Window does not end in the skyline");
        mesh.v.erase(mesh.v.begin()+start,mesh.v.end());mesh.tri.resize(mesh.tri.size()-street.tri.size());
        part("Bay window and plants");
        mesh=std::move(street);part("City");
        for(int i=0;i<Swift::count;i++)for(int j=0;j<Swift::poses;j++){
            Swift{mesh}.build(float(j)/Swift::poses);
            part(Swift::name(i)+(j?"."+std::to_string(j):""));
        }
        room.casement(0);part("Casement",windowPivot(0));
        fixed([&](const char* name){part(name);});
        furniture();
    }
    // The outdoor set fits the long hall and the oriel around the
    // same partitions before detaching the rooms for editing.
    template<class Store> void fixed(Store store){
        room.kitchen();store("Kitchen");
        dress.lounge();store("Sitting room");
        Parlour nook{mesh};
        nook.recess();nook.curtains();store("Return window");
        nook.settee();store("Settee and throw");
        nook.standard();store("Reading lamp");
        nook.occasional();store("Sofa table");
        Listening(mesh).cabinet();store("Record player and cabinet");
        Listening(mesh).green();store("Ficus");
        {Scope s(mesh,entry());room.entry();}
        store("Entry");
        {Scope s(mesh,Frame{{-2100,0,-750}}.turn(Y,jf::pi*.5f));room.hall();}
        store("Hall");
    }
    void furniture(){
        room.chair({},false);part("Walnut chair");
        room.chair({},true);part("Ochre chair");
        room.door(0);part("Front door",entranceHinge(0));
        room.freezer(0);part("Freezer",freezerHinge(0));
        room.box({},{38,61,12},4,room.white);
        room.box({0,22,6.4f},{14,2,1},0,room.sage);part("Switch");
        Satchel(mesh).hanging();part("School bag");
        for(int i=0;i<3;i++){
            float h=i?111:73,w=i==0?11:i==1?7:2;
            dress.box({0,h*.5f-11,0},{w,h+22,3},1,i==2?dress.coral:dress.carbon);
            if(i==2){
                dress.stud({0,-23,0},6,2,dress.coral);
                dress.stud({0,0,1},9.3f,7,dress.brass);
            }
            part(i==0?"Hours":i==1?"Minutes":"Seconds");
        }
    }
    // Interface normals face out of the denser medium. Above the
    // waterline there is glass against air. Below it there is a single
    // glass/water boundary, with no trapped layer of air to reflect the
    // far wall. The three surfaces share exactly the same contact ring.
    void tumbler(const string& name,V lean){
        auto taper=[](float y){return 31.55f+(y-9.25f)*4.6f/105.75f;};
        constexpr float level=79.2f;
        float line=taper(level);
        auto glass=Paint(0xf8fdff,GLASS,.026f);
        props.spin({},{{0,0},{29.8f,0},{31.4f,.12f},{32.48f,.44f},{33.52f,1.57f},
                       {33.64f,3.22f},{33.91f,9.43f},{38.33f,111.09f},{38.5f,115},
                       {38.34f,115.59f},{37.75f,116.04f},{37.22f,116.14f},
                       {36.55f,115.88f},{36.15f,115},{taper(111),111},{line,level}},glass,96);
        size_t wet=mesh.v.size();
        props.spin({},{{line,level},{taper(15),15},{taper(12),12},{31.33f,10.68f},
                       {30.68f,9.77f},{29.16f,9.25f},{27.2f,9.25f},{0,9.25f}},glass,96);
        for(size_t i=wet;i<mesh.v.size();i++)mesh.v[i].uv.w=-1;
        props.spin({},{{line,level},{34.07f,78.63f},{33,78.4f},{31.56f,78.4f},
                       {0,78.4f}},Paint(0xf6fcff,WATER,.038f),96);
        for(auto& v:mesh.v){
            auto& p=v.p;
            if(p.y<78||p.y>80)continue;
            float rise=simd_dot(p.xz,lean.xz)/36.f;
            p.y+=rise;
            p.xz*=1+rise*(4.6f/105.75f)/line;
        }
        part(name);
    }
    // The brew rises on one slider. The moving ripples and the splash
    // beads have distinct topologies, so each gets its own shape track.
    void teacup(){
        props.mug(props.teal,52,3);
        size_t n=mesh.v.size(),indices=mesh.tri.size();
        part("Teal mug");
        props.mug(props.teal,76,3);part("Teal mug.full");
        for(int k=0;k<=71;k++){
            Action a{};
            a.pouring=k/30.f;
            props.mug(props.teal,52,a.pouring);
            Mesh splash;
            if(mesh.v.size()>n){
                splash.v.assign(mesh.v.begin()+n,mesh.v.end());
                splash.tri.assign(mesh.tri.begin()+indices,mesh.tri.end());
                for(auto& p:splash.v)p.p.y+=a.teaLevel()-52;
                for(auto& i:splash.tri)i-=n;
                mesh.v.erase(mesh.v.begin()+n,mesh.v.end());mesh.tri.resize(indices);
            }
            part("Teal mug.ripple "+std::to_string(k));
            if(!splash.v.empty()){
                mesh=std::move(splash);
                part(k?"Splash."+std::to_string(k):"Splash");
            }
        }
    }
    void dressing(){
        Action a{};
        props.document(a,true);part("Letter - title");
        props.document(a,false);part("Letter - offer");
        a.verso=true;props.document(a,false);part("Letter - back");
        props.crate(a);part("Box from the office");
        tumbler("Tumbler",{});
        tumbler("Tumbler.towards window",-6*Z);
        tumbler("Tumbler.away from window",6*Z);
        tumbler("Tumbler.towards hall",-6*X);
        tumbler("Tumbler.towards door",6*X);
        props.box({},{33.56f,32.62f,33.3f},4.43f,Paint(0xe8f3ff,ICE,.18f),5);part("Ice");
        a.phone=1;
        for(int i=0;i<3;i++){
            a.clock=i?i==1?3.8f:4.4f:3.1f;
            props.phone(a);part(i==0?"Phone - news":i==1?"Phone - message":"Phone - reply");
        }
        a.bitten=0;props.sandwich(a);part("Sandwich");
        a.bitten=1;props.sandwich(a);part("Sandwich.bite");
        a.bitten=0;a.squeeze=1;props.sandwich(a);part("Sandwich.press");
        a.velvet=1;props.crate(a);part("Box from the office.press");
        props.carton();part("Ice cream");
        props.carton(.99f,1);part("Ice cream.scoop");
        props.carton(3);part("Ice cream.thaw");
        props.spoon(1);part("Spoon");
        props.spoon(.000001f);part("Spoon.empty");
        props.kettle(0);part("Kettle");
        props.kettle(.25f);part("Kettle.crack");
        props.kettle(.5f);part("Kettle.half");
        props.kettle(.75f);part("Kettle.raised");
        props.kettle(1);part("Kettle.open");
        props.mug(props.coral);part("Coral mug");
        teacup();
        props.laptop(0);part("Laptop - closed");
        props.laptop(1);part("Laptop - open");
        for(string key:{"V","B"}){
            props.laptop(1,nullptr,key);
            part("Laptop - open."+key);
        }
        a.prop[PLATE].visible=true;props.build(a);part("Plate");
    }
    void pages(){
        PrintShop shop;
        for(int i=0;i<PAGES;i++)@autoreleasepool{
            shop.page(Page(i));
            write(folder/"pages"/(std::to_string(i)+".rgba"),shop.data.data(),shop.data.size());
        }
    }
};

// The layout travels with each take. Keep camera, furniture, visibility
// and shape weights in separate named fields, even on a one-shot insert.
struct Sample {
    vector<float> values;
    string layout;
    bool first;
    explicit Sample(bool first):first(first){}
    void group(string key,int count){
        if(first)layout+=key+"\t"+std::to_string(count)+"\n";
    }
    void value(string key,float f){group(key,1);values.push_back(f);}
    void put(V v){values.insert(values.end(),{v.x,v.y,v.z});}
    void pose(string key,Frame f,bool visible=true){
        group(key,13);values.push_back(visible);put(f.o);put(f.x);put(f.y);put(f.z);
    }
    template<class Camera> void lens(const string& name,Camera& move,const Action& a){
        Lens camera=move.cover(a);
        float distance=len(camera.eye-camera.target);
        pose(name,camera.frame());
        value(name+" lens",36*distance/camera.width);
        float focus=camera.focus>0?camera.focus:distance;
        value(name+" focus",focus*.001f);
        value(name+" distance",distance);
        value(name+" radius",camera.aperture);
        Shot edit=move.shot(a);
        value(name+" shot",edit.start);
        value(name+" kind",edit.kind);
        value(name+" lead",edit.lead);
        Light source=move.lights(a,camera);
        group(name+" lighting",21);
        put(source.center);put(unit(source.key));put(unit(source.rim));
        put(source.keyRGB);put(source.rimRGB);put(source.skyRGB);
        put({source.dawn,source.exposure,source.lamp});
        value(name+" sun",source.sun);
        if(name=="Landscape"){
            // The two active domains are shared by both cameras. Use
            // the lens-independent origin, direction and residual motion
            // from the film's volume integrator.
            bool fresh=source.drift.w>.5f;
            float heat=source.jet.w,boil=sat(.5f*(source.spout.w-1));
            V dir=fresh?V{-.6f,0,.8f}:unit(horizontal(source.jet.xyz),X);
            V origin=fresh?source.drift.xyz:source.spout.xyz;
            Frame plume{origin,dir,Y,cross(dir,Y)};
            V trail=fresh?V{}:plume.local(origin+source.drift.xyz);
            pose("Steam",plume,boil>.001f);
            pose("Burner",Frame{{1270,935,-1850}},heat>.001f);
            value("Flame",heat);
            value("Boil",boil);
            value("Cup steam",fresh?1:0);
            value("Drift along",trail.x*.001f);
            value("Drift across",-trail.z*.001f);
            value("Seconds in scene",a.time);
        }
    }
    void props(const Action& a,const string& id){
        pose("Front door",entranceHinge(a.door));
        value("Light through door",ss(.054f,.563f,a.door));
        pose("Casement",windowPivot(a.window));
        for(int i=0;i<Swift::count;i++){
            auto bird=Swift::flight(a,i);
            string name=Swift::name(i);
            pose(name,bird.f,bird.visible);
            float phase=bird.phase*Swift::poses;
            for(int j=1;j<Swift::poses;j++)
                value(name+"."+std::to_string(j),sat(1-fabsf(j-phase)));
        }
        pose("Freezer",freezerHinge(a.freezer));
        value("Cold bulb",ss(.012f,.11f,a.freezer));
        value("Cold spill",ss(.012f,.57f,a.freezer));
        pose("Walnut chair",seat(a.chair[0]));
        pose("Ochre chair",seat(a.chair[1]));
        pose("Switch",wallSwitch(a.lamp));
        pose("School bag",entry(),a.clock>20||a.clock<6.34f);
        pose("Hours",timepiece().offset({0,0,53}).turn(Z,-tau*(a.clock/12)));
        pose("Minutes",timepiece().offset({0,0,57}).turn(Z,-tau*a.clock));
        pose("Seconds",timepiece().offset({0,0,61}).turn(Z,-tau*(a.clock*60)));
        auto use=[&](string key,Item item,bool active=true){
            auto& p=a.prop[item];
            pose(key,p.model,p.visible&&active);
        };
        use("Letter - title",LETTER,id=="00");
        use("Letter - offer",LETTER,id!="00"&&!a.verso);
        use("Letter - back",LETTER,id!="00"&&a.verso);
        use("Box from the office",BOX);
        Frame glass{a.prop[TUMBLER].model.o};
        pose("Tumbler",glass,a.prop[TUMBLER].visible);
        value("Tumbler.towards window",sat(-a.slosh.z/6));
        value("Tumbler.away from window",sat(a.slosh.z/6));
        value("Tumbler.towards hall",sat(-a.slosh.x/6));
        value("Tumbler.towards door",sat(a.slosh.x/6));
        float ice=powf(std::max(.0001f,a.ice),.56f);
        V center=V{3.22f,0,-2.68f}+a.slosh*.81f;
        center.y=78.4f+simd_dot(center.xz,a.slosh.xz)/36.f-11.39f*ice+.127f*a.slosh.y;
        float twist=.447f+.027f*sinf(.57f*a.time)+.063f*(a.slosh.x+a.slosh.z);
        float roll=.271f+.021f*sinf(.81f*a.time)+.042f*a.slosh.x;
        pose("Ice",glass.offset(center).turn(Y,twist).turn(Z,roll).turn(X,-.186f),
             a.prop[TUMBLER].visible&&a.ice>.0001f);
        value("Ice scale",ice);
        use("Phone - news",PHONE,a.clock<3.62f);
        use("Phone - message",PHONE,a.clock>=3.62f&&a.clock<4.f);
        use("Phone - reply",PHONE,a.clock>=4.f);
        use("Sandwich",SANDWICH);
        use("Ice cream",CARTON);
        use("Spoon",SPOON);
        use("Kettle",KETTLE);
        bool pour=a.pouring>=0&&a.pouring<1.438f;
        use("Pour",KETTLE,pour);
        value("Pour frame",pour?a.pouring*30:-1);
        use("Coral mug",MUG);
        use("Teal mug",MUG2);
        use("Laptop - closed",LAPTOP,a.screen<=0);
        use("Laptop - open",LAPTOP,a.screen>0);
        Props::Pads pads(&a);
        keyboard([&](int,float x,float z,float w,float h,const char* label){
            float travel=keyTravel(pads.tips,x,z,w,h);
            if((*label=='V'||*label=='B')&&!label[1])
                value(string("Laptop - open.")+label,travel/keyStroke);
            else if(travel>0)throw std::runtime_error(string("Unrecorded key ")+label);
        });
        use("Plate",PLATE);
        value("curl",a.curl);
        value("Box from the office.press",a.velvet);
        value("Sandwich.bite",a.bitten);
        value("Sandwich.press",a.squeeze);
        float melt=Props::melted(a.clock);
        value("Ice cream.scoop",Props::scrape(a)*(1-melt));
        value("Ice cream.thaw",melt);
        value("Spoon.empty",1-root(a.scoop));
        float hinge=4*a.lid();
        value("Kettle.crack",sat(1-fabsf(hinge-1)));
        value("Kettle.half",sat(1-fabsf(hinge-2)));
        value("Kettle.raised",sat(1-fabsf(hinge-3)));
        value("Kettle.open",sat(hinge-3));
        use("Splash",MUG2,a.pouring>=0&&a.pouring<1.714f);
        value("Ripple frame",a.pouring<0||a.pouring>=2.38f?-1:a.pouring*30);
        value("Clause",id=="00"?ss(2.34f,2.79f,a.time):0);
        value("Subtitle",id=="00"?ss(5.57f,5.64f,a.time)*ss(7.5f,6.9f,a.time):0);
        value("Cover",id=="00"?ss(6.96f,7.79f,a.time):0);
        value("Teal mug.full",(a.teaLevel()-52)/24);
        value("Backlight",a.phone);
        value("Mail",a.screen);
        value("Blackout",a.blackout);
        value("Clock",a.clock);
        int j=0;
        for(string who:{"June","Felix","Okafor","Ada"}){
            auto& p=a.actor[j++];
            value(who,p.visible);
            group(who+" marks",10);
            for(auto joint:{HEAD,WRIST_L,WRIST_R})put(p.bone[joint].o);
            values.push_back(p.e.blink);
        }
    }
};
template<class Camera,class More>
void recordTake(Kit& kit,const Take& data,More more){
    const string& id=data.id;
    Camera wide(data,16.f/9),tall(data,9.f/16);
    auto filename=kit.folder/"motion"/id;
    std::ofstream file(filename.string()+".raw",std::ios::binary);
    int n=0,pour=0;
    size_t width=0;
    for(auto& a:data.frames) {
        Sample row(n==0);
        row.lens("Landscape",wide,a);
        row.lens("Portrait",tall,a);
        row.props(a,id);
        more(row,a);
        if(n==0){
            kit.write(filename.string()+".layout",row.layout.data(),row.layout.size());
            width=row.values.size();
        }
        if(row.values.size()!=width)throw std::runtime_error("Uneven rows");
        for(float v:row.values)if(!std::isfinite(v))throw std::runtime_error("Invalid "+id);
        file.write((const char*)row.values.data(),row.values.size()*sizeof(float));
        if(a.pouring>=0&&a.pouring<1.438f){
            if(fabsf(a.pouring*30-pour)>.01f)throw std::runtime_error("Pour at unexpected time");
            kit.props.stream(a);
            kit.part(pour==0?"Pour":"Pour."+std::to_string(pour));
            pour++;
        }
        n++;
    }
    if(!file||n<1)throw std::runtime_error("Writing "+id);
    printf("%s  %d poses\n",id.c_str(),n);fflush(stdout);
}
#ifdef JF_CURTAIN
#include "curtain/portable.hpp"
#else
void take(Kit& kit,const string& id){
    Take data(id);
    rehearse(data);
    if(data.fps!=30)throw std::runtime_error("Expected a 30 fps take");
    for(auto role:{JUNE,FELIX,OKAFOR,ADA})
        portable::track(kit.folder/"curves",data.id,role,int(data.frames.size()),
            [&](int i)->const Pose&{return data.frames[i].actor[role];});
    recordTake<Coverage>(kit,data,[](Sample&,const Action&){});
}
#endif
}
int run(int argc,char** argv){
    try{
#ifdef JF_CURTAIN
        if(argc!=2)throw std::runtime_error("Usage: send-off <output-folder>");
        Kit kit(argv[1]);
        SendOff{kit}.exportSet();
#else
        if(argc<3)throw std::runtime_error("Usage: kitchen <output-folder> <book IDs...>");
        Kit kit(argv[1]);
        kit.stage();
        kit.dressing();
        kit.pages();
        for(int i=2;i<argc;i++)take(kit,argv[i]);
        printf("%zu meshes and shape targets, %zu points, %d pages\n",kit.names.size(),kit.points,PAGES);
#endif
        return 0;
    }catch(const std::exception& e){
        fprintf(stderr,"%s\n",e.what());return 1;
    }
}
int main(int argc,char** argv){
    @autoreleasepool{return run(argc,argv);}
}
