// The first cut is a reverse angle on a printed sheet. Verify the
// material, the reader's side and the two contact pads independently.
// Positions are in millimetres. Slight compression of a pad is expected.
#include "direction.hpp"
#include "coverage.hpp"
#include "properties.hpp"
using namespace jf;

namespace {
void printSide(bool title,bool watermark=false){
    Mesh sheet;
    Action a;
    a.verso=watermark;
    Props(sheet).document(a,title);
    size_t printed=0,reverse=0;
    for(const auto& v:sheet.v){
        V p=v.p.xyz;
        bool front=p.z>pageSurface(p.x,p.y,0);
        if(int(v.uv.z)!=(front?OFFER:title?TERMS:watermark?VERSO:COVER))
            throw std::runtime_error("Wrong printing on offer");
        if(front){
            if(fabsf(p.x-(v.uv.x-.5f)*210)>.01f||fabsf(p.y-v.uv.y*297)>.01f)
                throw std::runtime_error("Turned or mirrored offer");
            printed++;
        }else reverse++;
    }
    if(!printed||printed!=reverse)throw std::runtime_error("Incomplete sheet");
}

void letGo(const Take& take);

void check(const string& id){
    Take take(id);
    rehearse(take);
    bool title=id=="00";
    int cuts=0,rows=0;
    float wrist=0,least=1e6f,maxGap=0;
    Mesh skin;
    Coverage wide(take,16.f/9),tall(take,9.f/16);
    for(const auto& a:take.frames){
        // End before the right thumb disengages. The later turn in 17
        // and face-down landing in 19 deliberately reverse the sheet.
        if(!title&&a.time>28.14f)break;
        const auto& p=a.actor[FELIX];
        auto page=a.prop[LETTER].model;
        if(!p.visible||!a.prop[LETTER].visible)throw std::runtime_error("Missing offer or reader");
        float reader=page.local(a.eyes(FELIX)).z;
        float landscape=page.local(wide.cover(a).eye).z;
        float portrait=page.local(tall.cover(a).eye).z;
        auto shot=wide.shot(a);
        if(!title&&shot.kind==INSERT&&shot.item==LETTER){
            if(!(landscape>0&&portrait>0))throw std::runtime_error("Insert behind paper");
            cuts++;
        }
        skin.reset();
        float scale=len(p.bone[UPPER_L].o-p.bone[UPPER_R].o)/334.f;
        Hand hand(skin,p,Head(FELIX,p.e),scale,1);
        hand.sweep();
        auto contact=[&](int j,float sign){
            size_t start=skin.v.size();
            hand.finger(j);
            float d=1e6f;
            for(size_t k=start;k<skin.v.size();k++){
                V q=page.local(skin.v[k].p.xyz);
                if(fabsf(q.x)>105||q.y<0||q.y>297)continue;
                float gap=sign*(q.z-pageSurface(q.x,q.y,a.curl))-.18f;
                if(!std::isfinite(gap))throw std::runtime_error("Invalid finger sample");
                d=std::min(d,gap);
            }
            return d;
        };
        float bend=acosf(std::clamp(dot(hand.fore,hand.palm.z),-1.f,1.f))/deg;
        float thumb=contact(4,1),middle=contact(1,-1);
        printf("%s,%d,%.3f,%.3f,%.3f,%.3f,%.4f,%.4f\n",
               id.c_str(),rows++,reader,landscape,portrait,bend,thumb,middle);
        if(!(reader>0&&bend<(title?35.f:60.f)&&fabsf(thumb)<.5f&&fabsf(middle)<.5f))
            throw std::runtime_error("Review right hand on offer in "+id);
        least=std::min(least,reader);
        wrist=std::max(wrist,bend);
        maxGap=std::max({maxGap,fabsf(thumb),fabsf(middle)});
    }
    if(!rows||(!title&&!cuts))throw std::runtime_error("Missing reading shot");
    fprintf(stderr,"%s  %d frames, nearest reader %.2f mm, peak bend %.2f degrees, pad error %.3f mm\n",
            id.c_str(),rows,least,wrist,maxGap);
    if(!title)letGo(take);
}

// Interpolate the moving pad and the two neighbouring positions
// of the sheet at 240 Hz. A thumb can pass through the paper between
// two convincing stills when the signed distance changes quickly.
struct ThumbPath{
    vector<V> points;
    Frame last;
    float curl=0,worst=0;
    void step(Frame page,float bend,const Mesh& skin,size_t start,size_t end,float sign){
        vector<V> next;
        next.reserve(end-start);
        for(size_t j=start;j<end;j++)next.push_back(skin.v[j].p.xyz);
        if(!points.empty()){
            if(points.size()!=next.size())throw std::runtime_error("Thumb topology changed");
            for(int k=1;k<8;k++){
                float u=k/8.f;
                V origin=mix(last.o,page.o,u);
                auto inv=simd_inverse(simd_matrix(mix(last.x,page.x,u),mix(last.y,page.y,u),mix(last.z,page.z,u)));
                for(size_t j=0;j<next.size();j++){
                    V p=simd_mul(inv,mix(points[j],next[j],u)-origin);
                    if(p.y<0||p.y>297||fabsf(p.x)>105)continue;
                    float d=p.z-pageSurface(p.x,p.y,mix(curl,bend,u));
                    // The pad slides past the lower edge before the
                    // other side of the paper becomes accessible.
                    float gap=sign*d-.18f;
                    if(!std::isfinite(gap))throw std::runtime_error("Invalid thumb path");
                    worst=std::max(worst,-gap);
                }
            }
        }
        last=page;
        curl=bend;
        points.swap(next);
    }
};

// Follow the right hand past its last print-side contact. Slowing the
// wrist alone can still whip the fingertips around the edge of the page.
void letGo(const Take& take){
    if(take.frames.size()<871)throw std::runtime_error("Incomplete offer release");
    auto pose=[&](int i)->const Pose&{return take.at(i).actor[FELIX];};
    Mesh skin;
    ThumbPath pads[5];
    float flex=0,turn=0,speed=0,jerk=0,desk=999,phone=999,edge=999;
    auto degrees=[](float d){return acosf(std::clamp(d,-1.f,1.f))/deg;};
    for(int i=844;i<=868;i++){
        const auto& a=take.at(i);
        const auto& p=pose(i);
        if(!p.visible||!a.prop[LETTER].visible||!a.prop[PHONE].visible)
            throw std::runtime_error("Missing actor, offer or phone during release");
        skin.reset();
        float scale=len(p.bone[UPPER_L].o-p.bone[UPPER_R].o)/334.f;
        Hand hand(skin,p,Head(FELIX,p.e),scale,1);
        hand.sweep();
        hand.web();
        Frame u=hand.palm,v=Hand::plane(pose(i-1),1);
        float angle=degrees(.5f*(dot(u.x,v.x)+dot(u.y,v.y)+dot(u.z,v.z)-1));
        float bend=degrees(dot(hand.fore,u.z));
        if(!std::isfinite(angle+bend))throw std::runtime_error("Invalid palm rotation");
        flex=std::max(flex,bend);
        turn=std::max(turn,angle);
        auto sheet=a.prop[LETTER].model;
        for(int d=0;d<5;d++){
            auto tip=[&](int k){return pose(i+k).finger[1][d][3].xyz;};
            speed=std::max(speed,len(tip(0)-tip(-1)));
            jerk=std::max(jerk,len(tip(2)-3*tip(1)+3*tip(0)-tip(-1)));
            size_t from=skin.v.size();
            hand.finger(d);
            if(i<=852)pads[d].step(sheet,a.curl,skin,from,skin.v.size(),d==4?1:-1);
        }
        for(auto& vertex:skin.v){
            V w=vertex.p.xyz,q=sheet.local(w);
            float z=q.z-pageSurface(q.x,q.y,a.curl);
            float x=fmaxf(0,fabsf(q.x)-105),y=std::max({0.f,q.y-297,-q.y});
            float dist=hypotf(z,hypotf(x,y));
            if(!std::isfinite(dist))throw std::runtime_error("Invalid hand sample");
            if(i>844)edge=std::min(edge,dist-.18f);
            if(fabsf(w.x)<550&&fabsf(w.z)<390)desk=std::min(desk,w.y-630);
            phone=std::min(phone,phoneDistance(a.prop[PHONE].model.local(w)));
        }
    }
    float pressure=0;
    for(auto& pad:pads)pressure=std::max(pressure,pad.worst);
    fprintf(stderr,"01 release  bend %.2f° step %.2f° tip %.2f mm/frame third difference %.2f  "
            "paper %.3f, compression %.3f, desk %.2f, phone %.2f mm\n",
            flex,turn,speed,jerk,edge,pressure,desk,phone);
    if(flex>65||turn>10.3f||speed>41||jerk>12.5f||edge<.35f||pressure>.1f||desk<6||phone<48)
        throw std::runtime_error("Review offer release");
}

// A pinch through a moving edge needs two distances. Check contact
// against the finite sheet (including its lower rim), then check for
// interpenetration on the side each pad currently occupies.
struct PickupPath{
    vector<V> prior;
    Frame last;
    V tip{};
    float curl=0,error=0,wood=1e6f;
    int samples=0;
    bool under=false;
    void step(const Action& a,Mesh& skin){
        const auto& p=a.actor[FELIX];
        Frame page=a.prop[LETTER].model;
        V thumb=p.finger[1][4][3].xyz;
        skin.reset();
        Hand hand(skin,p,Head(FELIX,p.e),len(p.bone[UPPER_L].o-p.bone[UPPER_R].o)/334.f,1);
        hand.sweep();
        hand.web();
        size_t start[5];
        for(int i=0;i<5;i++){
            start[i]=skin.v.size();
            hand.finger(i);
        }
        if(!prior.empty()&&prior.size()!=skin.v.size())throw std::runtime_error("Pickup topology changed");
        for(int k=prior.empty()?8:1;k<=8;k++){
            float u=k/8.f;
            float bend=mix(curl,a.curl,u);
            V origin=mix(last.o,page.o,u);
            auto basis=simd_matrix(mix(last.x,page.x,u),mix(last.y,page.y,u),mix(last.z,page.z,u));
            auto inv=simd_inverse(basis);
            V pad=simd_mul(inv,mix(tip,thumb,u)-origin);
            float side=pad.z<pageSurface(pad.x,fmaxf(0,pad.y),bend)?-1.f:1.f;
            float thumbGap=1e6f,middleGap=1e6f;
            for(size_t j=0;j<skin.v.size();j++){
                V world=skin.v[j].p.xyz;
                if(k<8)world=mix(prior[j],world,u);
                wood=std::min(wood,world.y-630);
                V q=simd_mul(inv,world-origin);
                if(fabsf(q.x)>105||q.y>297)continue;
                float z=q.z-pageSurface(q.x,fmaxf(0,q.y),bend);
                if(!std::isfinite(z))throw std::runtime_error("Invalid pickup sample");
                if(j>=start[4])thumbGap=std::min(thumbGap,hypotf(fminf(0,q.y),z)-.18f);
                if(q.y<0)continue;
                if((j>=start[4]?side:1.f)*z-.18f<-.5f)throw std::runtime_error("Finger through offer");
                if(j>=start[1]&&j<start[2])middleGap=std::min(middleGap,z-.18f);
            }
            error=std::max({error,fabsf(thumbGap),fabsf(middleGap)});
            if(error>.5f||wood<-.05f)throw std::runtime_error("Missed letter pickup");
            if(!samples&&(origin.y>632||side<0))throw std::runtime_error("Letter lifted before contact");
            under=pad.y>0&&side<0&&origin.y>632;
            samples++;
        }
        prior.clear();
        for(const auto& v:skin.v)prior.push_back(v.p.xyz);
        last=page;
        tip=thumb;
        curl=a.curl;
    }
};

// The last two turns have different purposes. At night the print
// faces June after Felix looks up. At breakfast it must land on the wood.
void turn(const string& id){
    bool morning=id=="19";
    Take take(id);
    rehearse(take);
    Coverage wide(take,16.f/9),tall(take,9.f/16);
    Mesh skin;
    int front=0,back=0,flips=0;
    float previous=0,peak=0,error=0,clearance=1e6f;
    bool finish=false;
    float headroom=1e6f;
    ThumbPath release,catching,tips[2];
    PickupPath pickup;
    for(size_t frame=0;frame<take.frames.size();frame++){
        auto& a=take.frames[frame];
        if(!morning&&a.time<34.08f)continue;
        auto fail=[&](const string& message){
            throw std::runtime_error(message+" in "+id+" at frame "+std::to_string(frame));
        };
        const auto& p=a.actor[FELIX];
        if(!p.visible||!a.prop[LETTER].visible||!a.verso)fail("Missing offer, reverse or reader");
        Frame page=a.prop[LETTER].model;
        float reader=page.local(a.eyes(FELIX)).z;
        if(a.time<36.21f&&!(reader>0))fail("Reading the back");
        if(a.time>37.19f&&!(reader<0))fail("Missing turnover");
        if((previous<0&&reader>=0)||(previous>0&&reader<=0))flips++;
        previous=reader;
        auto shot=wide.shot(a);
        auto w=wide.cover(a),h=tall.cover(a);
        if(shot.kind==INSERT&&shot.item==LETTER){
            float ww=page.local(w.eye).z,hh=page.local(h.eye).z;
            if(ww>0&&hh>0)front++;
            else if(ww<0&&hh<0)back++;
            else fail("Camera pair on opposite sides of letter");
            for(auto& c:{wide,tall}){
                auto lens=c.cover(a);
                float scale=len(lens.eye-lens.target)/lens.width;
                for(float x:{-105.f,105.f})for(float y:{0.f,297.f}){
                    V v=lens.frame().local(page.at({x,y,pageSurface(x,y,a.curl)}));
                    float radius=std::max(fabsf(v.x),c.aspect*fabsf(v.y))*scale;
                    if(!(radius<-.47f*v.z))fail("Cut off a corner of the letter");
                }
            }
        }
        if(!morning){
            if(frame>=1032&&frame<=1045)pickup.step(a,skin);
            // Check the swept corner against the posed head too. At
            // mid-turn it passes between his nose and the camera.
            if(a.time>=36.07f&&a.time<=37.36f){
                skin.reset();
                Head face(FELIX,p.e,p.convergence);
                face.tissue=p.tissue;
                face.shell(skin);
                Frame head=p.skull(FELIX);
                for(const auto& v:skin.v){
                    V q=page.local(head.at(v.p.xyz));
                    float d=pageSurface(std::clamp(q.x,-105.f,105.f),std::clamp(q.y,0.f,297.f),a.curl);
                    float u=fmaxf(0,fabsf(q.x)-105),h=fmaxf(0,fabsf(q.y-148.5f)-148.5f);
                    headroom=fminf(headroom,sqrtf(sq(u)+sq(h)+sq(q.z-d))-.18f);
                }
                if(!(headroom>18))fail("Page too close to his face");
            }
            // His right-hand pinch travels around the bottom corner.
            // The left fingertips approach from behind, clear the
            // outer edge, then take the print side of the page.
            if(a.time>=35.97f&&a.time<=37.86f)for(int side:{1,0}){
                if(!side&&frame<1102)continue;
                skin.reset();
                Hand hand(skin,p,Head(FELIX,p.e),len(p.bone[UPPER_L].o-p.bone[UPPER_R].o)/334.f,side);
                hand.sweep();
                hand.web();
                size_t start=skin.v.size();
                for(int j=0;j<4;j++)hand.finger(j);
                size_t thumb=skin.v.size();
                hand.finger(4);
                tips[side].step(page,a.curl,skin,start,thumb,1);
                ThumbPath& path=side?release:catching;
                path.step(page,a.curl,skin,thumb,skin.v.size(),-1);
                if(path.worst>.5f||tips[side].worst>.5f)
                    fail(string(side?"Right":"Left")+" pad through edge between frames");
                float bend=acosf(std::clamp(dot(hand.fore,hand.palm.z),-1.f,1.f))/deg;
                if(!(bend<60))fail("Turnover wrist bend");
                peak=std::max(peak,bend);
            }
            continue;
        }
        if(a.time>=36.91f){
            if(!(page.z.y<-.999f))fail("Print left face up");
            float low=1e6f;
            for(float x:{-105.f,105.f})for(float y:{0.f,297.f}){
                V v=page.at({x,y,pageSurface(x,y,a.curl)+.18f});
                low=std::min(low,v.y-630);
            }
            if(!(low>=-.05f&&low<.05f))fail("Letter missed tabletop");
            finish=true;
        }
        if(a.time>37.075f)continue;
        skin.reset();
        Hand hand(skin,p,Head(FELIX,p.e),len(p.bone[UPPER_L].o-p.bone[UPPER_R].o)/334.f,1);
        hand.sweep();
        hand.web();
        size_t part[6];
        for(int j=0;j<5;j++){
            part[j]=skin.v.size();
            hand.finger(j);
        }
        part[5]=skin.v.size();
        hand.knuckles();
        float bend=acosf(std::clamp(dot(hand.fore,hand.palm.z),-1.f,1.f))/deg;
        if(!(bend<60))fail("Wrist bend");
        peak=std::max(peak,bend);
        auto gap=[&](int digit,float sign){
            float d=1e6f;
            for(size_t i=part[digit];i<part[digit+1];i++){
                V v=skin.v[i].p.xyz;
                if(fabsf(v.x)<600&&fabsf(v.z)<416)clearance=std::min(clearance,v.y-630);
                V q=page.local(v);
                if(fabsf(q.x)>105||q.y<0||q.y>297)continue;
                float height=q.z-pageSurface(q.x,q.y,a.curl);
                float distance=(sign?sign*height:fabsf(height))-.18f;
                if(!std::isfinite(distance))fail("Invalid finger");
                d=std::min(d,distance);
            }
            return d;
        };
        if(a.time>35.75f&&a.time<36.97f){
            // After the thumb clears the bottom edge, it can return
            // over the other face as the sheet lands on the table.
            release.step(page,a.curl,skin,part[4],part[5],a.time<36.787f?1:-1);
            if(release.worst>.5f)fail("Thumb through edge between frames");
        }
        bool opposed=a.time<36.68f;
        float thumb=gap(4,opposed?1.f:0.f);
        float middle=gap(1,-1);
        for(int j:{0,2,3})if(gap(j,-1)<-.5f)fail("Finger through page");
        if(clearance<-.05f)fail("Hand through table");
        if(opposed){
            if(!(fabsf(thumb)<.5f&&fabsf(middle)<.5f))fail("Lost pinch");
            error=std::max({error,fabsf(thumb),fabsf(middle)});
            printf("%s,%zu,%.3f,%.3f,%.3f,%.3f,%.4f,%.4f\n",id.c_str(),frame,reader,
                   page.local(w.eye).z,page.local(h.eye).z,bend,thumb,middle);
        }else if(a.time<36.944f&&!(fabsf(middle)<.5f))fail("Lost contact before landing");
    }
    if(!front||flips!=1||(morning?(!back||!finish):back>0))
        throw std::runtime_error("Missing letter shot or unexpected turn in "+id);
    fprintf(stderr,"%s  Insert shows %d frames of print and %d of reverse. One turnover.\n",id.c_str(),front,back);
    if(morning)fprintf(stderr,"Peak bend %.2f degrees, pinch error %.3f mm, fingers %.2f mm above table\n",
                       peak,error,clearance);
    if(!morning){
        if(pickup.samples!=105||!pickup.under)throw std::runtime_error("Incomplete pickup");
        fprintf(stderr,"Pickup at 240 Hz, pad error %.3f mm, hand %.3f mm above table\n",pickup.error,pickup.wood);
    }
    if(!morning){
        fprintf(stderr,"Face clearance %.2f mm\n",headroom);
        if(catching.points.empty())throw std::runtime_error("Missing left-hand catch");
        fprintf(stderr,"Turn peak bend %.2f degrees, maximum pad pressure %.3f mm at 240 Hz\n",
                peak,std::max({catching.worst,release.worst,tips[0].worst,tips[1].worst}));
    }
    if(release.points.empty())throw std::runtime_error("Did not test thumb release in "+id);
    fprintf(stderr,"Thumb compression between frames %.3f mm at 240 Hz\n",release.worst);
}
}
int main(){
    try{
        puts("take,frame,reader,landscape,portrait,wrist,thumb,middle");
        printSide(true);printSide(false);printSide(false,true);
        check("00");check("01");turn("17");turn("19");
    }catch(const std::exception& e){
        fprintf(stderr,"check-offer: %s\n",e.what());
        return 1;
    }
}
