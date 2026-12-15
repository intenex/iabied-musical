#pragma once

// Included by kitchen.mm in the send-off build. Detach the scenery on
// the same mesh boundaries used by the picture, then export the moving
// pieces in local coordinates. This path never uses the movie as input.
struct SendOff {
    Kit& kit;
    Mesh& mesh=kit.mesh;
    using Passage=curtain::Passage;
    using Flight=curtain::Flight;
    using Casement=curtain::Casement;
    using Traffic=curtain::Traffic;
    using Drifts=curtain::Drifts;
    static string num(int i){return std::to_string(i+1);}
    static string sash(int i){return "Sash "+num(i);}
    static string glass(int i){return "Glass "+num(i);}
    static string leaf(int i){return "Plane leaf "+num(i);}
    static string passing(int i){
        if(i==Passage::barge)return "Lighter";
        if(i>=Passage::clock){
            static constexpr auto faces=std::array{"South","East","North","West"};
            int j=i-Passage::clock;
            return string(faces[j/2])+(j%2?" minute hand":" hour hand");
        }
        if(i>=Passage::swifts)return "River swift "+num(i-Passage::swifts);
        if(i==Passage::ferry)return "Ferry";
        static constexpr auto models=std::array{"Coupe","Estate","Van","Bus"};
        return string(models[Traffic::trip(i).type])+" "+num(i);
    }
    static string flightKey(int j){return j==Flight::beats?"Glide":"Beat "+num(j);}

    struct End {string name; size_t vertices,indices; bool triangles;};
    vector<End> sections;
    explicit SendOff(Kit& k):kit(k){}
    void divide(string name,bool triangles=false){
        sections.push_back({name,mesh.v.size(),mesh.tri.size(),triangles});
    }
    // Fitting the apartment and surveying the coast use a single
    // coordinate space. Split only after every position is final.
    void detach(){
        Mesh source=std::move(mesh);
        mesh={};
        size_t p=0,i=0;
        for(auto& end:sections){
            mesh.v.assign(source.v.begin()+p,source.v.begin()+end.vertices);
            mesh.tri.assign(source.tri.begin()+i,source.tri.begin()+end.indices);
            for(auto& index:mesh.tri){
                if(index<p||index>=end.vertices)throw std::runtime_error("Part crosses a seam "+end.name);
                index-=p;
            }
            kit.part(end.name,{},end.triangles);
            p=end.vertices;i=end.indices;
        }
        if(p!=source.v.size()||i!=source.tri.size())throw std::runtime_error("Missing last section");
        sections.clear();
    }
    void apartment(){
        auto& home=kit.room;
        home.table();kit.part("Dining table");
        home.pendant();kit.part("Pendant");
        home.shell();divide("Rooms and rug");
        home.window();
        size_t end=home.mount.end;
        auto cut=std::find_if(mesh.tri.begin(),mesh.tri.end(),[=](auto i){return i>=end;});
        if(cut==mesh.tri.end()||std::any_of(cut,mesh.tri.end(),[=](auto i){return i<end;}))
            throw std::runtime_error("Missing old skyline");
        mesh.tri.erase(cut,mesh.tri.end());
        mesh.v.erase(mesh.v.begin()+end,mesh.v.end());
        divide("Bay window and plants");
        kit.fixed([&](const char* name){divide(name);});
        curtain::fitInterior(mesh,home.mount);
        detach();
        kit.furniture();
        kit.dressing();
        kit.pages();
        PrintShop shop;
        curtain::Tickets::typeset(shop);
        kit.write(kit.folder/"pages"/(std::to_string(curtain::Tickets::layer)+".rgba"),
                  shop.data.data(),shop.data.size());
    }
    void window(){
        auto pane=[&](V corner,float w,float h){
            mesh.patch(1,1,[&](float u,float v){
                return Vertex(corner+V{u*w,h*v,0},Paint(0xe9f6fe,GLASS,.024f),Q{u,v,0,0},-Z);
            });
        };
        for(int i=0;i<3;++i){
            Casement(mesh).leaf(i,0);
            kit.part(sash(i),Casement::axis(i,0));
            pane(V{19,19,0},Casement::span[i]-38,Casement::high-38);
            kit.part(glass(i));
        }
        // The ten panes in street.metal are drawn separately to keep
        // the reflected room in focus behind the glass.
        for(int i=0;i<3;++i)pane(V{-1635.f+600*i,1874,-2927},570,391);
        kit.part("Glass transom");
        for(int i=0;i<4;++i)pane(V{-1522.5f+388*i,-1243,-2421},381,279);
        kit.part("Glass downstairs");
    }
    void closeups(const Take& take){
        auto& pot=kit.props;
        pot.mug(Paint(0x417f7b,GLAZE,.26f),82);
        pot.band({0,93,0},40.5,1.64f,pot.linen,48);
        pot.band({0,87,0},40.6,.74f,pot.ochre,48);
        pot.band({0,9,0},38.61f,1.23f,pot.ochre,48);
        kit.part("Coffee");
        // Retain the film's 36 short locks. Fold the skull scale into
        // the mesh so that the animated basis is a pure rotation.
        auto p=fitting(FELIX,true);
        float k=len(p.skull(FELIX).x);
        curtain::neckline(mesh,Frame{{},X*k,Y*k,Z*k});
        kit.part("Felix nape");
        // Save the quilted facing in chest space. Only the residual
        // motion of the collar and webbing needs shape keys.
        std::ofstream pads(kit.folder/"motion"/"facing.raw",std::ios::binary);
        vector<float> xyz;
        size_t n=0;
        for(auto& a:take.frames){
            auto& girl=a.actor[ADA];
            if(!girl.visible)continue;
            auto chest=girl.bone[CHEST];
            curtain::shoulderPads(mesh,girl);
            if(n&&n!=mesh.v.size())throw std::runtime_error("Changing facing topology");
            xyz.clear();
            for(auto& v:mesh.v){
                auto q=chest.local(v.p.xyz);
                xyz.insert(xyz.end(),{q.x,q.y,q.z});
            }
            pads.write((const char*)xyz.data(),xyz.size()*sizeof(float));
            if(!n){
                n=mesh.v.size();
                kit.part("Ada facing",chest);
            }else mesh.reset();
        }
        if(!pads||!n)throw std::runtime_error("No backpack detail");
    }
    void neighbourhood(){
        using namespace jf::curtain;
        Street building(mesh);
        for(int f=-2;f<=3;f++)for(int col=-2;col<=2;col++){
            building.row(f,col);
            divide("Bay "+num(f+2)+string(1,char('A'+col+2)));
        }
        Oriel(mesh).build();divide("Oriel");
        FrontRoom(mesh).build();divide("Downstairs");
        Ironwork(mesh).build();divide("Fire escape");
        Pavement(mesh).build();divide("Pavement");
        Arcade(mesh).build();divide("Bakery");
        WalkUps(mesh).build();divide("Walk-ups");
        PlaneTree(mesh).row();divide("Plane trees",true);
        Motors(mesh).build();divide("Parked cars");
        Bicycle(mesh).build();divide("Bicycle");
        checkSet("Street",[](Mesh& g){Street(g).build();},true);
        detach();
        int j=0;
        for(auto& l:Drifts::air().leaves){
            mesh.add(l.blade);
            kit.part(leaf(j++),{},true);
        }
    }
    // Fail the export if a new set section would silently be lost.
    // Only the view-centred sky box is replaced by Blender's world.
    template<class Build> void checkSet(const char* label,Build build,bool sky=false){
        Mesh ref;
        build(ref);
        size_t n=mesh.v.size();
        bool ok=ref.v.size()>=n&&ref.tri.size()>=mesh.tri.size();
        if(ok&&sky){
            ok=n<ref.v.size();
            for(size_t i=n;i<ref.v.size();i++)ok&=int(ref.v[i].p.w)==SKY;
        }else ok=ok&&ref.v.size()==n&&ref.tri.size()==mesh.tri.size();
        if(ok)ok=std::equal(mesh.tri.begin(),mesh.tri.end(),ref.tri.begin());
        if(ok)for(size_t i=0;i<n;++i){
            const auto &a=mesh.v[i],&b=ref.v[i];
            if(!simd_all(a.p==b.p)||!simd_all(a.n==b.n)||!simd_all(a.c==b.c)||!simd_all(a.uv==b.uv)){
                ok=false;break;
            }
        }
        if(!ok)throw std::runtime_error(string("Scenery changed in ")+label);
        printf("%s  %zu points matched, %zu triangles\n",label,n,mesh.tri.size()/3);fflush(stdout);
    }
    void river(){
        using namespace jf::curtain;
        {
            Scope survey(mesh,Frame{{},1000*X,1000*Y,1000*Z});
            Coast(mesh).banks();divide("City and quays");
            Wharves(mesh).upstream();divide("Wharves");
            Barge(mesh).bollards();divide("Bollards");
            Exchange(mesh).build();divide("Exchange");
            Embankment(mesh).path();divide("Embankment");
            Suspension(mesh).bridge();divide("Suspension bridge");
            Coast(mesh).hills();divide("Hills");
        }
        checkSet("Harbour",[](Mesh& g){Coast(g).build();});
        detach();
        for(int i=0;i<Passage::count;++i){
            auto name=passing(i);
            if(i>=Passage::swifts&&i<Passage::clock){
                for(int j=0;j<=Flight::beats;++j){
                    Swift{mesh}.build(float(j)/Flight::beats,j==Flight::beats);
                    kit.part(j?name+"."+flightKey(j):name);
                }
            }else{
                Passage::vehicle(mesh,i);
                kit.part(name);
            }
        }
    }
    void motion(Sample& row,const Action& a){
        for(int i=0;i<3;++i){
            row.pose(sash(i),Casement::axis(i,a.window));
            row.pose(glass(i),Casement::axis(i,a.window));
        }
        auto &mr=a.actor[OKAFOR],&felix=a.actor[FELIX],&girl=a.actor[ADA];
        row.pose("Coffee",mr.visible?curtain::coffeeFrame(mr):Frame{},mr.visible);
        Frame roots=felix.bone[HEAD];
        roots.o=felix.skull(FELIX).o;
        row.pose("Felix nape",roots,felix.visible);
        row.pose("Ada facing",girl.bone[CHEST],girl.visible);
        int j=0;
        for(auto& l:Drifts::air().leaves)row.pose(leaf(j++),l.frame(a.time));
        auto weights=Flight::keys(a.time,1);
        for(int i=0;i<Passage::count;++i){
            auto name=passing(i);
            bool show=i>=Passage::ferry||fabsf(Traffic::along(i,a.time))<=Traffic::garage;
            row.pose(name,Passage::frame(i,a.time),show);
            if(i>=Passage::swifts&&i<Passage::clock){
                Q w=weights[i-Passage::swifts];
                for(int k=1;k<=Flight::beats;++k){
                    float beat=k==int(w.x)?1-w.z:k==int(w.y)?w.z:0;
                    row.value(name+"."+flightKey(k),k==Flight::beats?w.w:beat*(1-w.w));
                }
            }
        }
    }
    void exportSet(){
        Take data("20");
        curtain::Call::prepare(data);
        if(data.fps!=30)throw std::runtime_error("Expected a 30 fps take");
        for(auto role:{JUNE,FELIX,OKAFOR,ADA})
            portable::track(kit.folder/"curves",data.id,role,int(data.frames.size()),
                [&](int i)->const Pose&{return data.frames[i].actor[role];});
        recordTake<curtain::Camera>(kit,data,[&](Sample& row,const Action& a){motion(row,a);});
        apartment();
        window();
        closeups(data);
        neighbourhood();
        river();
        printf("%zu meshes and targets, %zu points, %d pages\n",kit.names.size(),kit.points,PAGES+1);
    }
};
